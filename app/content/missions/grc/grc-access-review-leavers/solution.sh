#!/usr/bin/env bash
# Reference solution for grc-access-review-leavers. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
A=ad-accounts.csv; L=hr-leavers.csv; S=hr-staff.csv
join_l() { awk -F, 'NR==FNR {if (FNR>1) left[$1]=$4; next} FNR>1 && ($2 in left) && $4=="yes" {print left[$2]","$0}' "$L" "$A"; }
echo "leaver_enabled_count=$(join_l | wc -l | tr -d ' ')"
echo "privileged_leaver=$(join_l | grep 'Domain Admins' | cut -d, -f2)"
echo "oldest_orphan=$(join_l | sort | head -n1 | cut -d, -f2)"
echo "used_after_leaving=$(join_l | awk -F, '$8 > $1 {print $2}')"
echo "unknown_owner=$(awk -F, 'FILENAME!=ARGV[3] {if (FNR>1) known[$1]=1; next} FNR>1 && $4=="yes" && $2!="SERVICE" && !($2 in known) {print $1}' "$S" "$L" "$A")"
