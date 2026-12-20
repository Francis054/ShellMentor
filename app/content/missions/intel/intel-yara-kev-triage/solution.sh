#!/usr/bin/env bash
# Reference solution for intel-yara-kev-triage. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cat > "$T/sikastealer.yar" <<'YAR'
rule SikaStealer_Loader
{
    meta:
        description = "SikaStealer loader (training IOC set)"
        tlp = "GREEN"
    strings:
        $ua    = "Mozilla/5.0 (Windows NT 10.0; GhanaUpdater/2.1)" ascii
        $mutex = "Global\\SikaMutex_77" ascii
        $pdb   = "C:\\build\\sikastealer\\Release\\loader.pdb" ascii
    condition:
        all of them
}
YAR
hit=$(yara -r "$T/sikastealer.yar" samples | awk '{print $2}' | head -n1)
echo "matching_sample=$(basename "$hit")"
echo "c2_domain=$(strings "$hit" | grep '^cfg:c2=' | sed -E 's#^cfg:c2=hxxps?://([^/]+).*#\1#')"
echo "sample_sha256=$(sha256sum "$hit" | awk '{print $1}')"
python3 - <<'PY'
import json
v = json.load(open("kev-snapshot.json"))["vulnerabilities"]
print("volta_count=%d" % sum(1 for x in v if x["vendorProject"] == "Volta Networks"))
k = min((x["dueDate"], x["cveID"]) for x in v if x["knownRansomwareCampaignUse"] == "Known")
print("ransomware_earliest_due=" + k[1])
PY
