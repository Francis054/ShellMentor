#!/usr/bin/env bash
# Reference solution for grc-policy-as-code-baseline. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
python3 - <<'PY'
import csv, os, re, subprocess
from collections import Counter
from datetime import datetime

AUDIT = datetime(2026, 12, 1)
controls = list(csv.DictReader(open("control-matrix.csv")))
inventory = {r["hostname"]: r for r in csv.DictReader(open("asset-inventory.csv"))}
hosts = sorted(os.listdir("hosts"))

def active(path):
    if not os.path.exists(path):
        return []
    return [l.strip() for l in open(path) if l.strip() and not l.lstrip().startswith("#")]

def sshd(h, key, default):
    for l in active(f"hosts/{h}/etc/ssh/sshd_config"):
        parts = l.split()
        if parts[0].lower() == key.lower():
            return parts[1]
    return default

def kv(path, key, sep=None):
    for l in active(path):
        if sep:
            k, _, v = l.partition(sep)
        else:
            k, v = (l.split() + [""])[:2]
        if k.strip() == key:
            return v.strip()
    return None

def watches(h, path):
    return any(l.split()[:2] == ["-w", path] for l in active(f"hosts/{h}/etc/audit/rules.d/audit.rules"))

def cert(h):
    p = f"hosts/{h}/etc/nginx/tls/server.crt"
    end = subprocess.run(["openssl", "x509", "-in", p, "-noout", "-enddate"], capture_output=True, text=True).stdout
    end = datetime.strptime(end.strip().split("=", 1)[1].replace(" GMT", ""), "%b %d %H:%M:%S %Y")
    txt = subprocess.run(["openssl", "x509", "-in", p, "-noout", "-text"], capture_output=True, text=True).stdout
    bits = int(re.search(r"Public-Key: \((\d+) bit\)", txt).group(1))
    return end, bits

def check(h, cid):
    e = f"hosts/{h}/etc"
    if cid == "THL-BL-01": return sshd(h, "PermitRootLogin", "prohibit-password") == "no"
    if cid == "THL-BL-02": return sshd(h, "PasswordAuthentication", "yes") == "no"
    if cid == "THL-BL-03": return int(sshd(h, "MaxAuthTries", "6")) <= 4
    if cid == "THL-BL-04":
        v = kv(f"{e}/login.defs", "PASS_MAX_DAYS"); return v is not None and int(v) <= 90
    if cid == "THL-BL-05":
        v = kv(f"{e}/security/pwquality.conf", "minlen", "="); return v is not None and int(v) >= 12
    if cid == "THL-BL-06": return watches(h, "/etc/shadow")
    if cid == "THL-BL-07": return watches(h, "/etc/sudoers")
    if cid == "THL-BL-08":
        for l in active(f"{e}/nginx/conf.d/ssl.conf"):
            if l.startswith("ssl_protocols"):
                protos = l.rstrip(";").split()[1:]
                return bool(protos) and all(p in ("TLSv1.2", "TLSv1.3") for p in protos)
        return False
    if cid == "THL-BL-09": return cert(h)[1] >= 2048
    if cid == "THL-BL-10": return cert(h)[0] > AUDIT
    if cid == "THL-BL-11": return h in inventory and inventory[h]["owner"].strip() != ""
    if cid == "THL-BL-12":
        d = f"{e}/cron.d"
        return any("/usr/local/bin/thl-backup" in l
                   for f in sorted(os.listdir(d)) for l in active(f"{d}/{f}"))
    raise SystemExit("unknown control " + cid)

results = [(h, c["control_id"], c["csf_function"], check(h, c["control_id"])) for h in hosts for c in controls]
expired = [h for h in hosts if cert(h)[0] <= AUDIT]
print("expired_cert_host=" + ",".join(expired))
fc = Counter(c for h, c, f, ok in results if not ok).most_common()
print("most_failed_control=" + fc[0][0])
fh = Counter(h for h, c, f, ok in results if not ok).most_common()
print("worst_host=" + fh[0][0])
passed = sum(ok for *_, ok in results)
print(f"compliance_pct={passed * 100 / len(results):g}")
tot, ok_ = Counter(), Counter()
for h, c, f, ok in results:
    tot[f] += 1; ok_[f] += ok
print("weakest_function=" + min(tot, key=lambda f: ok_[f] / tot[f]))
PY
