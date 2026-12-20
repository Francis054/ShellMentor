"""The only commands a lab can run. Each adapter turns validated arguments into a
fixed argv — there is no shell, no free-form flags, and no way to name a target
outside the lab. This file is the runner's own copy of the rules; Django checks
scope first, this checks again."""
from __future__ import annotations

import ipaddress
import re
from urllib.parse import urlsplit

HOST_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,62}$")
PATH_RE = re.compile(r"^/[A-Za-z0-9._~/%?&=+\-]*$")
PARAM_RE = re.compile(r"^[A-Za-z0-9_\-]{1,40}$")


class Rejected(ValueError):
    pass


def check_host(host: str, lab: dict) -> str:
    """lab = {"targets": {name: ip}, "subnet": "172.x.0.0/16"}. Host must be a lab
    target name or an IP inside the lab subnet."""
    host = (host or "").strip().lower()
    names = {n.lower(): ip for n, ip in lab["targets"].items()}
    if host in names:
        return host
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        raise Rejected(f"'{host}' is not a target in this lab") from None
    if ip not in ipaddress.ip_network(lab["subnet"]) or str(ip) not in names.values():
        raise Rejected(f"{ip} is outside this lab's scope")
    return str(ip)


def check_url(url: str, lab: dict) -> str:
    parts = urlsplit((url or "").strip())
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise Rejected("URL must start with http:// or https:// and name a lab target")
    if parts.username or parts.password:
        raise Rejected("URLs with credentials are not allowed")
    check_host(parts.hostname, lab)
    if parts.port is not None and not (1 <= parts.port <= 65535):
        raise Rejected("bad port")
    path = parts.path or "/"
    if parts.query:
        path += "?" + parts.query
    if not PATH_RE.match(path):
        raise Rejected("URL path contains characters that are not allowed")
    return f"{parts.scheme}://{parts.hostname}{':' + str(parts.port) if parts.port else ''}{path}"


def _choice(v, options, name):
    if v not in options:
        raise Rejected(f"{name} must be one of {', '.join(options)}")
    return v


def _int(v, lo, hi, name):
    try:
        n = int(v)
    except (TypeError, ValueError):
        raise Rejected(f"{name} must be a number") from None
    if not lo <= n <= hi:
        raise Rejected(f"{name} must be between {lo} and {hi}")
    return n


NMAP_PROFILES = {
    "quick": ["-T4", "-F"],
    "services": ["-T4", "-sV", "--top-ports", "200"],
    "scripts": ["-T4", "-sV", "-sC", "--top-ports", "100"],
}
NUCLEI_PROFILES = {
    "quick": ["-tags", "tech,misconfig,exposure,panel", "-severity", "info,low,medium,high,critical"],
    "cves": ["-tags", "cve", "-severity", "medium,high,critical"],
}


def build(adapter: str, args: dict, lab: dict) -> tuple[list[str], int]:
    """Returns (argv, timeout_seconds)."""
    if adapter == "nmap":
        host = check_host(args.get("target"), lab)
        prof = _choice(args.get("profile", "quick"), list(NMAP_PROFILES), "profile")
        return ["nmap", "-sT", "-Pn", "-n", *NMAP_PROFILES[prof], host], 600
    if adapter == "http-probe":
        url = check_url(args.get("url"), lab)
        return ["curl", "-sS", "-k", "-i", "--max-time", "20", "-A", "ShellMentor-lab", url], 60
    if adapter == "nuclei":
        url = check_url(args.get("url"), lab)
        prof = _choice(args.get("profile", "quick"), list(NUCLEI_PROFILES), "profile")
        return ["nuclei", "-u", url, "-t", "/opt/nuclei-templates", *NUCLEI_PROFILES[prof],
                "-duc", "-nc", "-rl", "50", "-timeout", "8", "-stats", "-si", "15"], 900
    if adapter == "sqlmap":
        url = check_url(args.get("url"), lab)
        param = args.get("param", "")
        if not PARAM_RE.match(param or ""):
            raise Rejected("param must be a parameter name such as q or id")
        level = _int(args.get("level", 1), 1, 3, "level")
        risk = _int(args.get("risk", 1), 1, 2, "risk")
        tech = _choice(args.get("technique", "BEU"), ["BEU", "B", "E", "U", "T"], "technique")
        return ["sqlmap", "-u", url, "-p", param, "--batch", f"--level={level}", f"--risk={risk}",
                f"--technique={tech}", "--disable-coloring", "--output-dir=/tmp/sqlmap", "--banner",
                "--threads=2", "--timeout=15"], 900
    if adapter == "gitleaks":
        _choice(args.get("repo", "leaky-app"), ["leaky-app"], "repo")
        return ["gitleaks", "git", "/samples/leaky-app", "--no-banner", "-v", "--redact=60", "--exit-code", "0"], 120
    raise Rejected(f"unknown adapter '{adapter}'")
