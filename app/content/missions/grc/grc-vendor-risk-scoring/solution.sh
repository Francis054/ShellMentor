#!/usr/bin/env bash
# Reference solution for grc-vendor-risk-scoring. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
echo "no_mfa_count=$(grep -l '^  Q01: no$' vendors/*.yaml | wc -l | tr -d ' ')"
python3 - <<'PY'
import csv, glob
sheet = list(csv.DictReader(open("scoring-sheet.csv")))
approved = {"ghana", "south africa"}
vendors = []
for path in sorted(glob.glob("vendors/*.yaml")):
    meta, ans = {}, {}
    for line in open(path):
        if line.startswith("#") or ":" not in line:
            continue
        k, v = line.split(":", 1)
        (ans if line.startswith("  ") else meta)[k.strip()] = v.strip()
    vendors.append((meta, ans))
res = [m["vendor_id"] for m, a in vendors
       if m["handles_personal_data"] == "yes" and m["data_location"].lower() not in approved]
print("residency_vendor=" + ",".join(res))
mand, scores = 0, []
for m, a in vendors:
    failed = [q for q in sheet if a.get(q["question_id"]) != q["pass_answer"]]
    if any(q["mandatory"] == "yes" for q in failed):
        mand += 1
    scores.append((sum(int(q["weight"]) for q in failed), m["vendor_id"]))
scores.sort(reverse=True)
print(f"mandatory_fail_count={mand}")
print(f"top_risk_vendor={scores[0][1]}")
print(f"top_risk_score={scores[0][0]}")
PY
