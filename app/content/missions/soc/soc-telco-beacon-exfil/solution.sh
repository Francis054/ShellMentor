#!/usr/bin/env bash
# Reference solution for soc-telco-beacon-exfil. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
python3 - <<'PY'
import csv, ipaddress, statistics, collections
conns = collections.defaultdict(list)
for row in csv.DictReader(open("firewall.csv")):
    if row["action"] != "allow" or ipaddress.ip_address(row["dst_ip"]).is_private and row["dst_ip"].startswith("10."):
        continue
    t = int(__import__("datetime").datetime.strptime(row["timestamp"], "%Y-%m-%dT%H:%M:%SZ").timestamp())
    conns[(row["src_ip"], row["dst_ip"])].append(t)
best = None
for k, ts in conns.items():
    if len(ts) < 20: continue
    ts.sort(); iv = [b - a for a, b in zip(ts, ts[1:])]
    spread = statistics.pstdev(iv)
    if best is None or spread < best[0]:
        best = (spread, k, statistics.median(iv))
_, (host, c2ip), interval = best
print("infected_host=" + host)
print("beacon_interval=%d" % round(interval))
doms = sorted({l.split("query=")[1].split()[0] for l in open("dns.log") if "answer=" + c2ip + " " in l})
assert len(doms) == 1
print("c2_domain=" + doms[0])
up = collections.Counter(); used = collections.defaultdict(set)
for l in open("proxy.log"):
    if l.startswith("#"): continue
    f = l.split()
    dom = f[4].split("/")[2]
    used[dom].add(f[1])
    if f[1] == host and f[3] == "POST":
        up[dom] += int(f[6])
exd = next(d for d, _ in up.most_common() if used[d] == {host})
print("exfil_domain=" + exd)
print("exfil_bytes=%d" % up[exd])
PY
