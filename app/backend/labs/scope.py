"""Scope gate, Django side. The runner checks again with its own view of Docker,
and lab networks are internal, so a bypass here still reaches nothing outside."""
import ipaddress
from urllib.parse import urlsplit

from .catalog import ADAPTERS, TEMPLATES
from .models import LabInstance


class OutOfScope(ValueError):
    pass


def scope_list(lab: LabInstance) -> list[str]:
    out = []
    for t in lab.targets:
        out += [t["name"], t["ip"], f"http://{t['name']}:{t['port']}/"]
    return out


def _host_ok(host: str, lab: LabInstance) -> None:
    host = (host or "").strip().lower()
    names = {t["name"]: t["ip"] for t in lab.targets}
    if host in names:
        return
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        raise OutOfScope(f"'{host or '(empty)'}' is not a target in this lab. In scope: {', '.join(names) or 'none'}.") from None
    if not lab.subnet or ip not in ipaddress.ip_network(lab.subnet) or str(ip) not in names.values():
        raise OutOfScope(f"{ip} is outside this lab's scope. Only the lab targets may be tested.")


def check(lab: LabInstance, adapter: str, args: dict) -> None:
    if not lab.active:
        raise OutOfScope("This lab is not running.")
    if adapter not in ADAPTERS or adapter not in TEMPLATES[lab.template]["adapters"]:
        raise OutOfScope(f"'{adapter}' is not available in this lab.")
    for spec in ADAPTERS[adapter]["args"]:
        v = args.get(spec["name"], spec.get("default"))
        if spec["type"] == "target":
            _host_ok(str(v or ""), lab)
        elif spec["type"] == "url":
            parts = urlsplit(str(v or ""))
            if parts.scheme not in ("http", "https"):
                raise OutOfScope("URLs must start with http:// or https://")
            _host_ok(parts.hostname or "", lab)
        elif spec["type"] == "choice" and str(v) not in spec["options"]:
            raise OutOfScope(f"{spec['label']} must be one of: {', '.join(spec['options'])}")
