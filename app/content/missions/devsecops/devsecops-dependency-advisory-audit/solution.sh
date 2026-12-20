#!/usr/bin/env bash
# Reference solution for devsecops-dependency-advisory-audit. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
echo "pypi_advisories=$(jq '[.advisories[] | select(.ecosystem == "PyPI")] | length' advisories.json)"
python3 - <<'PY'
import json, re

def v(s):  # compare versions as numbers, never as strings ("1.10.0" > "1.9.2")
    return tuple(int(x) for x in s.split("."))

adv = json.load(open("advisories.json"))["advisories"]

installed = []  # (ecosystem, name, version, lock path)
for line in open("sika-ledger/backend/requirements.txt"):
    line = line.split("#", 1)[0].strip()
    if not line:
        continue
    name, ver = line.split("==")
    installed.append(("PyPI", re.sub(r"\[.*\]", "", name).lower(), ver.strip(), None))
lock = json.load(open("sika-ledger/frontend/package-lock.json"))["packages"]
for path, meta in lock.items():
    if path:
        installed.append(("npm", path.split("node_modules/")[-1], meta["version"], path))

hits = []
for eco, name, ver, path in installed:
    for a in adv:
        if a["ecosystem"] == eco and a["package"] == name and v(a["introduced"]) <= v(ver) < v(a["fixed"]):
            hits.append((a, name, path))

kente = [a for a, n, _ in hits if n == "kente-auth"]
print("kente_auth_fix=" + max((a["fixed"] for a in kente), key=v))
print("highest_cvss_id=" + max(hits, key=lambda h: h[0]["cvss"])[0]["id"])
print("vuln_package_count=%d" % len({n for _, n, _ in hits}))
direct = set(lock[""]["dependencies"])
nested = [p for a, n, p in hits if p and n not in direct]
parents = {p.split("node_modules/")[1].rstrip("/") for p in nested if p.count("node_modules/") > 1}
assert len(parents) == 1, parents
print("vulnerable_parent=" + parents.pop())
PY
