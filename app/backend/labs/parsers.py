"""Tool output -> findings. Pure functions, tested on sample output."""
import re

NMAP_PORT = re.compile(r"^(\d+)/(tcp|udp)\s+open\s+(\S+)\s*(.*)$", re.M)
NUCLEI_LINE = re.compile(r"^\[([^\]]+)\]\s+\[([^\]]+)\]\s+\[(info|low|medium|high|critical)\]\s+(\S+)(.*)$", re.M)
SECURITY_HEADERS = {
    "content-security-policy": ("medium", "CWE-1021"),
    "strict-transport-security": ("low", "CWE-319"),
    "x-frame-options": ("low", "CWE-1021"),
    "x-content-type-options": ("low", "CWE-16"),
}


def nmap(out: str) -> list[dict]:
    return [{"severity": "info", "title": f"Open port {p}/{proto} ({svc})",
             "detail": f"Service: {svc} {extra.strip()}".strip(), "cwe": ""}
            for p, proto, svc, extra in NMAP_PORT.findall(out)]


def http_probe(out: str) -> list[dict]:
    head = out.split("\r\n\r\n")[0].split("\n\n")[0].lower()
    if not head.startswith("http/") and "\nhttp/" not in head:
        return []
    found = []
    for h, (sev, cwe) in SECURITY_HEADERS.items():
        if f"\n{h}:" not in head:
            found.append({"severity": sev, "title": f"Missing {h} header", "cwe": cwe,
                          "detail": f"The response does not set {h}, so the browser protection it provides is off."})
    if m := re.search(r"\nx-powered-by:\s*(.+)", head):
        found.append({"severity": "info", "title": "Technology disclosed in X-Powered-By", "cwe": "CWE-200",
                      "detail": f"X-Powered-By: {m.group(1).strip()}"})
    return found


def nuclei(out: str) -> list[dict]:
    seen, found = set(), []
    for tid, proto, sev, url, extra in NUCLEI_LINE.findall(out):
        key = (tid, url)
        if key in seen:
            continue
        seen.add(key)
        found.append({"severity": sev, "title": tid.split(":")[0], "cwe": "",
                      "detail": f"{proto} {url} {extra.strip()}".strip()})
    return found


def sqlmap(out: str) -> list[dict]:
    if not re.search(r"Parameter: \S+ \((GET|POST|URI)\)", out) or "is vulnerable" not in out and "sqlmap identified" not in out:
        return []
    params = sorted(set(re.findall(r"Parameter: (\S+) \((?:GET|POST|URI)\)", out)))
    types = sorted(set(re.findall(r"Type: ([^\n]+)", out)))
    dbms = re.search(r"back-end DBMS: ([^\n]+)", out)
    return [{"severity": "critical", "title": f"SQL injection in parameter {', '.join(params)}", "cwe": "CWE-89",
             "detail": f"Techniques: {'; '.join(types) or 'see output'}."
                       + (f" Back-end DBMS: {dbms.group(1).strip()}." if dbms else "")}]


def gitleaks(out: str) -> list[dict]:
    found = []
    for block in out.split("Finding:")[1:]:
        rule = re.search(r"RuleID:\s*(\S+)", block)
        file = re.search(r"File:\s*(\S+)", block)
        line = re.search(r"Line:\s*(\d+)", block)
        found.append({"severity": "high", "cwe": "CWE-798",
                      "title": f"Hard-coded secret ({rule.group(1) if rule else 'unknown rule'})",
                      "detail": f"{file.group(1) if file else '?'}:{line.group(1) if line else '?'}"})
    return found


PARSERS = {"nmap": nmap, "http-probe": http_probe, "nuclei": nuclei, "sqlmap": sqlmap, "gitleaks": gitleaks}
