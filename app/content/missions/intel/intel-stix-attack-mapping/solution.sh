#!/usr/bin/env bash
# Reference solution for intel-stix-attack-mapping. Prints key=answer lines.
# Learners will use jq; python3 is used here so the check runs anywhere.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
python3 - <<'PY'
import json
o = json.load(open("hv-bundle.json"))["objects"]
print("indicator_count=%d" % sum(1 for x in o if x["type"] == "indicator"))
actor = next(x for x in o if x["type"] == "intrusion-set" and x["name"] == "Harmattan Viper")
mid = next(x["target_ref"] for x in o if x["type"] == "relationship"
           and x["relationship_type"] == "uses" and x["source_ref"] == actor["id"])
print("malware_name=" + next(x["name"] for x in o if x["id"] == mid))
print("kora_indicator_count=%d" % sum(1 for x in o if x["type"] == "relationship"
      and x["relationship_type"] == "indicates" and x["target_ref"] == mid))
PY
report=$(cat cti-report.md)
# Initial access: an attached file, no links -> Spearphishing Attachment
grep -q 'Excel workbook attached' <<<"$report" && grep -q 'No links were used' <<<"$report"
echo "initial_access_technique=$(awk -F, '$3=="Phishing: Spearphishing Attachment"{print $1}' attack-techniques.csv)"
# Exfiltration: over the same HTTPS channel as C2, no cloud or other protocol
grep -q 'same HTTPS channel' <<<"$report"
echo "exfil_technique=$(awk -F, '$3=="Exfiltration Over C2 Channel"{print $1}' attack-techniques.csv)"
