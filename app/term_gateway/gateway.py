"""Terminal gateway: browser WebSocket <-> `docker exec` in the learner's workbench.

  wss://<site>/term/ws?ticket=<ticket>

The ticket is minted by Django (POST /api/labs/instances/<id>/terminal/) for the
lab's owner: base64url(json {lab, uid, exp}) "." base64url(HMAC-SHA256). It is
valid for 60 s and names one lab; the gateway re-reads the workbench from
Docker (labels must match) and never takes a container name from the client.

The gateway reaches Docker only through docker-socket-proxy. Nothing is added
to the lab network, so the lab stays internal.

Client -> server frames (text JSON): {"t":"i","d":"<input>"} | {"t":"r","cols":N,"rows":N}
Server -> client frames: binary terminal output.
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import logging
import os
import time
from collections import Counter
from urllib.parse import parse_qs, urlsplit

import httpx
from websockets.asyncio.server import ServerConnection, serve
from websockets.exceptions import ConnectionClosed

DOCKER = os.environ.get("DOCKER_HOST_URL", "http://docker-socket-proxy:2375")
SECRET = os.environ.get("TERM_TICKET_SECRET", "").encode()
ORIGINS = {o.strip() for o in os.environ.get("TERM_ALLOWED_ORIGINS", "").split(",") if o.strip()}
MAX_SESSIONS_PER_LAB = 3
NS = os.environ.get("LAB_NAMESPACE", "dhgh")  # must match the sandbox runner's
PREFIX, LABEL, ROLE = f"{NS}-lab-", f"{NS}.lab", "dhgh.role"
log = logging.getLogger("term")
sessions: Counter[str] = Counter()


class Refused(Exception):
    pass


def _b64d(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def verify_ticket(ticket: str, now: float | None = None) -> dict:
    try:
        body, sig = ticket.split(".", 1)
        want = hmac.new(SECRET, body.encode(), hashlib.sha256).digest()
        if not SECRET or not hmac.compare_digest(want, _b64d(sig)):
            raise Refused("bad ticket")
        data = json.loads(_b64d(body))
    except (ValueError, json.JSONDecodeError) as exc:
        raise Refused("bad ticket") from exc
    if not isinstance(data, dict) or not str(data.get("lab", "")).isdigit():
        raise Refused("bad ticket")
    if float(data.get("exp", 0)) < (now or time.time()):
        raise Refused("ticket expired")
    return data


async def find_workbench(api: httpx.AsyncClient, lab: str) -> str:
    name = f"{PREFIX}{lab}-workbench"
    r = await api.get(f"/containers/{name}/json")
    if r.status_code == 404:
        raise Refused("your lab's workbench is not running")
    r.raise_for_status()
    info = r.json()
    labels = info.get("Config", {}).get("Labels") or {}
    if labels.get(LABEL) != lab or labels.get(ROLE) != "workbench":
        raise Refused("workbench failed its safety check")
    if not info.get("State", {}).get("Running"):
        raise Refused("your lab's workbench is not running")
    return info["Id"]


async def start_exec(api: httpx.AsyncClient, cid: str, cols: int, rows: int):
    r = await api.post(f"/containers/{cid}/exec", json={
        "AttachStdin": True, "AttachStdout": True, "AttachStderr": True, "Tty": True,
        "User": "learner", "WorkingDir": "/home/learner",
        "Env": ["TERM=xterm-256color", "HOME=/home/learner"],
        "Cmd": ["tmux", "new-session", "-A", "-s", "main"],
        "ConsoleSize": [rows, cols],
    })
    r.raise_for_status()
    eid = r.json()["Id"]
    u = urlsplit(DOCKER)
    reader, writer = await asyncio.open_connection(u.hostname, u.port or 80)
    body = json.dumps({"Detach": False, "Tty": True, "ConsoleSize": [rows, cols]}).encode()
    writer.write(
        f"POST /exec/{eid}/start HTTP/1.1\r\nHost: docker\r\nContent-Type: application/json\r\n"
        f"Connection: Upgrade\r\nUpgrade: tcp\r\nContent-Length: {len(body)}\r\n\r\n".encode() + body)
    await writer.drain()
    head = await reader.readuntil(b"\r\n\r\n")
    if b" 101 " not in head.split(b"\r\n", 1)[0]:
        writer.close()
        raise Refused("could not open a shell in the workbench")
    return eid, reader, writer


async def handler(ws: ServerConnection) -> None:
    req = ws.request
    origin = req.headers.get("Origin", "")
    if ORIGINS and origin not in ORIGINS:
        await ws.close(4403, "origin not allowed")
        return
    qs = parse_qs(urlsplit(req.path).query)
    async with httpx.AsyncClient(base_url=DOCKER, timeout=15) as api:
        try:
            claims = verify_ticket((qs.get("ticket") or [""])[0])
            lab = str(claims["lab"])
            if sessions[lab] >= MAX_SESSIONS_PER_LAB:
                raise Refused("too many terminals open for this lab")
            cid = await find_workbench(api, lab)
            cols = min(max(int((qs.get("cols") or ["120"])[0]), 20), 400)
            rows = min(max(int((qs.get("rows") or ["32"])[0]), 5), 200)
            eid, reader, writer = await start_exec(api, cid, cols, rows)
        except (Refused, ValueError) as exc:
            await ws.close(4400, str(exc)[:120])
            return
        except httpx.HTTPError:
            log.exception("docker error")
            await ws.close(4500, "the lab service is unavailable")
            return

        sessions[lab] += 1
        log.info("terminal open lab=%s uid=%s", lab, claims.get("uid"))

        async def pump_out():
            while chunk := await reader.read(65536):
                await ws.send(chunk)

        async def pump_in():
            async for msg in ws:
                if isinstance(msg, bytes):
                    continue
                try:
                    m = json.loads(msg)
                except json.JSONDecodeError:
                    continue
                if m.get("t") == "i" and isinstance(m.get("d"), str):
                    writer.write(m["d"].encode()[:65536])
                    await writer.drain()
                elif m.get("t") == "r":
                    c = min(max(int(m.get("cols", 80)), 20), 400)
                    rws = min(max(int(m.get("rows", 24)), 5), 200)
                    await api.post(f"/exec/{eid}/resize", params={"h": rws, "w": c})

        tasks = [asyncio.create_task(pump_out()), asyncio.create_task(pump_in())]
        try:
            await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        except ConnectionClosed:
            pass
        finally:
            for t in tasks:
                t.cancel()
            writer.close()
            sessions[lab] -= 1
            log.info("terminal closed lab=%s", lab)
            try:
                await ws.close(1000, "session ended")
            except ConnectionClosed:
                pass


async def main() -> None:
    if not SECRET:
        raise SystemExit("TERM_TICKET_SECRET is not set")
    async with serve(handler, "0.0.0.0", 8091, max_size=1 << 16, ping_interval=20, ping_timeout=30):
        log.info("term gateway listening on :8091")
        await asyncio.Future()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    asyncio.run(main())
