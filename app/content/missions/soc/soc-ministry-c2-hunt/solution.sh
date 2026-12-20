#!/usr/bin/env bash
# Reference solution for soc-ministry-c2-hunt. Prints key=answer lines.
# Learners will usually use jq; python3 is used here so the check runs anywhere.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
dl=$(grep -v '^#' proxy.log | awk '{print $5}' | grep -E '\.(hta|js|exe|iso|vbs|scr)$' | grep -v phishdrill | head -n1)
domain=$(awk -F/ '{print $3}' <<<"$dl")
file=${dl##*/}
echo "malicious_domain=$domain"
python3 - "$file" <<'PY'
import json, sys, base64, re, collections
fname = sys.argv[1]
ev = [json.loads(l) for l in open("sysmon.jsonl") if l.strip()]
p = next(e for e in ev if e["EventID"] == 1 and fname in e.get("CommandLine", ""))
print("payload_process=" + p["Image"].split("\\")[-1].lower())
child = next(e for e in ev if e["EventID"] == 1 and e.get("ParentProcessId") == p["ProcessId"])
enc = child["CommandLine"].split("-enc ", 1)[1].split()[0]
script = base64.b64decode(enc).decode("utf-16le")
print("c2_domain=" + re.search(r"https?://([^/']+)", script).group(1))
c = collections.Counter(e["DestinationIp"] for e in ev
                        if e["EventID"] == 3 and e["Image"].lower().endswith("powershell.exe"))
print("c2_ip=" + c.most_common(1)[0][0])
reg = next(e for e in ev if e["EventID"] == 13)
key = reg["TargetObject"]
tid = "T1547.001" if "\\CurrentVersion\\Run" in key else "unknown"
# confirm the ID exists in the reference excerpt
assert any(l.startswith(tid) and "Run Keys" in l for l in open("attack-reference.txt"))
print("persistence_technique=" + tid)
PY
