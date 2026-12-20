"""Sandbox runner — the only component with Docker access (through a
docker-socket-proxy that exposes containers, networks and images only).

  POST   /labs            {lab_id, template, mission?}  -> {network, subnet, targets:[{name,ip,port}], workbench}
  DELETE /labs/<id>                                      -> 204
  POST   /runs            {lab_id, adapter, args, lab}   -> NDJSON stream {"out": "..."}..., {"exit": n}

Bearer-token auth (SANDBOX_RUNNER_TOKEN). Every lab gets its own Docker network
with internal=true: targets and tools can reach each other and nothing else.
"""
from __future__ import annotations

import hmac
import ipaddress
import json
import logging
import os
import re
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import httpx

from adapters import Rejected, build

DOCKER = os.environ.get("DOCKER_HOST_URL", "http://docker-socket-proxy:2375")
TOKEN = os.environ.get("SANDBOX_RUNNER_TOKEN", "")
TOOLS_IMAGE = os.environ.get("TOOLS_IMAGE", "dhgh-tools:latest")
WORKBENCH_IMAGE = os.environ.get("WORKBENCH_IMAGE", "dhgh-workbench:latest")
ROLE = "dhgh.role"
MISSION = re.compile(r"^[a-z0-9][a-z0-9-]{0,80}$")
# LAB_NAMESPACE keeps two ShellMentor installs on one Docker host (e.g. dev and the local edition) apart.
NS = os.environ.get("LAB_NAMESPACE", "dhgh")
PREFIX = f"{NS}-lab-"
LABEL = f"{NS}.lab"
log = logging.getLogger("runner")

TEMPLATES = {
    "juice-shop": [{"name": "juiceshop", "image": "bkimminich/juice-shop:latest", "port": 3000, "mem": 1024}],
    "dvwa": [{"name": "dvwa", "image": "vulnerables/web-dvwa:latest", "port": 80, "mem": 512}],
    "web-pair": [
        {"name": "juiceshop", "image": "bkimminich/juice-shop:latest", "port": 3000, "mem": 1024},
        {"name": "dvwa", "image": "vulnerables/web-dvwa:latest", "port": 80, "mem": 512},
    ],
    "devsecops": [],  # gitleaks on the bundled repo; no network target
    "workbench": [],  # SOC, forensics, DevSecOps, intel, GRC missions: the workbench and its files only
}
LAB_ID = re.compile(r"^[0-9]{1,12}$")

client = httpx.Client(base_url=DOCKER, timeout=httpx.Timeout(30, read=None))


def d(method: str, path: str, **kw) -> httpx.Response:
    r = client.request(method, path, **kw)
    if r.status_code >= 400 and r.status_code != 404:
        raise RuntimeError(f"docker {method} {path.split('?')[0]}: {r.status_code} {r.text[:200]}")
    return r


def ensure_image(image: str) -> None:
    if d("GET", f"/images/{image}/json").status_code == 404:
        name, _, tag = image.partition(":")
        with client.stream("POST", f"/images/create?fromImage={name}&tag={tag or 'latest'}") as r:
            for _ in r.iter_lines():
                pass


def create_lab(lab_id: str, template: str, mission: str | None = None) -> dict:
    net = PREFIX + lab_id
    destroy_lab(lab_id)
    d("POST", "/networks/create", json={"Name": net, "Internal": True, "Driver": "bridge",
                                        "Labels": {LABEL: lab_id}})
    info = d("GET", f"/networks/{net}").json()
    subnet = info["IPAM"]["Config"][0]["Subnet"]
    targets = []
    for t in TEMPLATES[template]:
        ensure_image(t["image"])
        cname = f"{net}-{t['name']}"
        body = {
            "Image": t["image"], "Labels": {LABEL: lab_id},
            "HostConfig": {"NetworkMode": net, "Memory": t["mem"] * 1024 * 1024, "NanoCpus": 1_000_000_000,
                           "PidsLimit": 512, "SecurityOpt": ["no-new-privileges"],
                           # a scan can crash a fragile target; bring it back rather than end the lab
                           "RestartPolicy": {"Name": "on-failure", "MaximumRetryCount": 5}},
            "NetworkingConfig": {"EndpointsConfig": {net: {"Aliases": [t["name"]]}}},
        }
        cid = d("POST", f"/containers/create?name={cname}", json=body).json()["Id"]
        d("POST", f"/containers/{cid}/start")
        ip = d("GET", f"/containers/{cid}/json").json()["NetworkSettings"]["Networks"][net]["IPAddress"]
        targets.append({"name": t["name"], "ip": ip, "port": t["port"]})
    for t in targets:
        wait_ready(lab_id, net, t["name"], t["port"])
    workbench = start_workbench(lab_id, net, mission, targets)
    return {"network": net, "subnet": subnet, "targets": targets, "workbench": workbench}


def start_workbench(lab_id: str, net: str, mission: str | None, targets: list[dict]) -> str:
    """The learner's own Linux box for the browser terminal: non-root, no
    capabilities, read-only system, a private tmpfs home, on the internal lab
    network only (so it reaches the targets and nothing else)."""
    cname = f"{net}-workbench"
    env = ["TERM=xterm-256color",
           "DHGH_TARGETS=" + " ".join(f"{t['name']}:{t['port']}" for t in targets)]
    if mission:
        env.append(f"DHGH_MISSION={mission}")
    body = {
        "Image": WORKBENCH_IMAGE, "Hostname": "workbench", "Env": env, "User": "1000:1000",
        "Labels": {LABEL: lab_id, ROLE: "workbench"},
        "HostConfig": {"NetworkMode": net, "Memory": 768 * 1024 * 1024, "NanoCpus": 1_500_000_000,
                       "PidsLimit": 256, "CapDrop": ["ALL"], "SecurityOpt": ["no-new-privileges"],
                       "ReadonlyRootfs": True,
                       "Tmpfs": {"/home/learner": "rw,exec,size=256m,uid=1000,gid=1000,mode=0700",
                                 "/tmp": "rw,exec,size=256m,mode=1777"}},
        "NetworkingConfig": {"EndpointsConfig": {net: {"Aliases": ["workbench"]}}},
    }
    cid = d("POST", f"/containers/create?name={cname}", json=body).json()["Id"]
    d("POST", f"/containers/{cid}/start")
    return cname


def wait_ready(lab_id: str, net: str, host: str, port: int, seconds: int = 180) -> None:
    """Targets take a while to boot (Juice Shop ~20 s). Probe from inside the lab
    network with the tools image, so learners never meet a half-started lab."""
    probe = f"for i in $(seq {seconds}); do nc -z -w 1 {host} {port} && exit 0; sleep 1; done; exit 1"
    body = {"Image": TOOLS_IMAGE, "Entrypoint": ["sh", "-c"], "Cmd": [probe], "User": "65534:65534",
            "Labels": {LABEL: lab_id, "dhgh.tool": "probe"},
            "HostConfig": {"NetworkMode": net, "CapDrop": ["ALL"], "SecurityOpt": ["no-new-privileges"],
                           "Memory": 64 * 1024 * 1024, "ReadonlyRootfs": True}}
    cid = d("POST", "/containers/create", json=body).json()["Id"]
    try:
        d("POST", f"/containers/{cid}/start")
        code = d("POST", f"/containers/{cid}/wait", timeout=seconds + 30).json().get("StatusCode", 1)
    finally:
        d("DELETE", f"/containers/{cid}?force=true")
    if code != 0:
        raise RuntimeError(f"target {host}:{port} did not start in {seconds}s")


def destroy_lab(lab_id: str) -> None:
    flt = json.dumps({"label": [f"{LABEL}={lab_id}"]})
    for c in d("GET", "/containers/json", params={"all": "true", "filters": flt}).json():
        d("DELETE", f"/containers/{c['Id']}?force=true&v=true")
    d("DELETE", f"/networks/{PREFIX}{lab_id}")


def lab_view(lab_id: str) -> dict:
    """The runner's own view of a lab, read from Docker — never trusted from the caller."""
    net = PREFIX + lab_id
    r = d("GET", f"/networks/{net}")
    if r.status_code == 404:
        raise Rejected("this lab is not running")
    info = r.json()
    if info.get("Labels", {}).get(LABEL) != lab_id or not info.get("Internal"):
        raise Rejected("lab network failed its safety check")
    targets = {}
    flt = json.dumps({"label": [f"{LABEL}={lab_id}"]})
    for c in d("GET", "/containers/json", params={"all": "true", "filters": flt}).json():
        if c["Labels"].get("dhgh.tool") or c["Labels"].get(ROLE) == "workbench":
            continue  # tool containers and the learner's workbench are not targets
        full = d("GET", f"/containers/{c['Id']}/json").json()
        ep = full["NetworkSettings"]["Networks"].get(net) or {}
        names = (ep.get("DNSNames") or []) + (ep.get("Aliases") or [])
        alias = next((n for n in names if not n.startswith(PREFIX) and not re.fullmatch(r"[0-9a-f]{12}", n)), None)
        if alias and not full["State"]["Running"]:
            raise Rejected(f"target '{alias}' is down (it may have crashed under load and is restarting); try again in a minute")
        if alias and ep.get("IPAddress"):
            targets[alias] = ep["IPAddress"]
    return {"subnet": info["IPAM"]["Config"][0]["Subnet"], "targets": targets, "network": net}


def run_tool(lab_id: str, adapter: str, args: dict):
    lab = lab_view(lab_id) if adapter != "gitleaks" else {"subnet": "0.0.0.0/32", "targets": {}, "network": "none"}
    argv, timeout = build(adapter, args, lab)
    yield {"out": "$ " + " ".join(argv) + "\n"}
    net = lab["network"]
    if adapter != "gitleaks":
        ports = {t["name"]: t["port"] for tpl in TEMPLATES.values() for t in tpl}
        for host in lab["targets"]:
            try:
                wait_ready(lab_id, net, host, ports.get(host, 80), seconds=90)
            except RuntimeError:
                yield {"out": f"[runner] warning: {host} is not answering yet; running anyway\n"}
    body = {
        "Image": TOOLS_IMAGE, "Cmd": argv, "Tty": True, "Labels": {LABEL: lab_id, "dhgh.tool": adapter},
        "Env": ["HOME=/tmp"], "User": "65534:65534",
        "HostConfig": {"NetworkMode": net, "Memory": 1024 * 1024 * 1024, "NanoCpus": 1_500_000_000,
                       "PidsLimit": 256, "CapDrop": ["ALL"], "SecurityOpt": ["no-new-privileges"],
                       "ReadonlyRootfs": True, "Tmpfs": {"/tmp": "rw,size=256m"}},
    }
    cid = d("POST", "/containers/create", json=body).json()["Id"]
    try:
        d("POST", f"/containers/{cid}/start")
        deadline = time.monotonic() + timeout
        with client.stream("GET", f"/containers/{cid}/logs?follow=1&stdout=1&stderr=1") as r:
            for chunk in r.iter_text():
                if chunk:
                    yield {"out": chunk}
                if time.monotonic() > deadline:
                    d("POST", f"/containers/{cid}/kill")
                    yield {"out": f"\n[runner] stopped after {timeout}s time limit\n"}
                    break
        code = d("POST", f"/containers/{cid}/wait", timeout=60).json().get("StatusCode", -1)
        yield {"exit": code}
    finally:
        d("DELETE", f"/containers/{cid}?force=true")


class Handler(BaseHTTPRequestHandler):
    server_version = "dhgh-runner"

    def _auth(self) -> bool:
        got = self.headers.get("Authorization", "")
        ok = bool(TOKEN) and hmac.compare_digest(got, f"Bearer {TOKEN}")
        if not ok:
            self._json(401, {"error": "unauthorised"})
        return ok

    def _json(self, code: int, obj) -> None:
        data = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _body(self) -> dict:
        n = int(self.headers.get("Content-Length") or 0)
        if n > 65536:
            raise Rejected("request too large")
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        if self.path == "/health":
            self._json(200, {"ok": True})
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self):
        if not self._auth():
            return
        try:
            body = self._body()
            lab_id = str(body.get("lab_id", ""))
            if not LAB_ID.match(lab_id):
                raise Rejected("bad lab id")
            if self.path == "/labs":
                template = body.get("template")
                if template not in TEMPLATES:
                    raise Rejected("unknown template")
                mission = body.get("mission") or None
                if mission is not None and not MISSION.match(str(mission)):
                    raise Rejected("bad mission")
                self._json(200, create_lab(lab_id, template, mission))
            elif self.path == "/runs":
                self.send_response(200)
                self.send_header("Content-Type", "application/x-ndjson")
                self.end_headers()
                try:
                    for ev in run_tool(lab_id, str(body.get("adapter")), dict(body.get("args") or {})):
                        self.wfile.write((json.dumps(ev) + "\n").encode())
                        self.wfile.flush()
                except Rejected as exc:
                    self.wfile.write((json.dumps({"rejected": str(exc)}) + "\n").encode())
                except Exception as exc:  # noqa: BLE001
                    log.exception("run failed")
                    self.wfile.write((json.dumps({"error": f"runner error: {exc.__class__.__name__}"}) + "\n").encode())
            else:
                self._json(404, {"error": "not found"})
        except Rejected as exc:
            self._json(400, {"rejected": str(exc)})
        except Exception as exc:  # noqa: BLE001
            log.exception("request failed")
            self._json(500, {"error": f"runner error: {exc.__class__.__name__}"})

    def do_DELETE(self):
        if not self._auth():
            return
        m = re.fullmatch(r"/labs/([0-9]{1,12})", self.path)
        if not m:
            self._json(404, {"error": "not found"})
            return
        destroy_lab(m.group(1))
        self.send_response(204)
        self.end_headers()

    def log_message(self, fmt, *args):
        log.info("%s %s", self.address_string(), fmt % args)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    if not TOKEN:
        raise SystemExit("SANDBOX_RUNNER_TOKEN is not set")
    ThreadingHTTPServer(("0.0.0.0", 8090), Handler).serve_forever()
