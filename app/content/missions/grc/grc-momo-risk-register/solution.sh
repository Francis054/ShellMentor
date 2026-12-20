#!/usr/bin/env bash
# Reference solution for grc-momo-risk-register. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
R=risk-register.csv
top=$(awk -F, 'NR>1 {print $6*$7","$1","$5}' "$R" | sort -t, -k1,1rn | head -n1)
echo "top_risk_id=$(cut -d, -f2 <<<"$top")"
echo "top_risk_score=$(cut -d, -f1 <<<"$top")"
echo "high_count=$(awk -F, 'NR>1 && $6*$7 >= 15' "$R" | wc -l | tr -d ' ')"
echo "top_region=$(awk -F, 'NR>1 {t[$3] += $6*$7} END {for (r in t) print t[r]","r}' "$R" | sort -t, -k1,1rn | head -n1 | cut -d, -f2)"
cat_=$(cut -d, -f3 <<<"$top")
echo "treating_control=$(awk -F, -v c="$cat_" 'NR>1 && $3==c {print $1}' control-catalogue.csv)"
