#!/usr/bin/env bash
# Reference solution for soc-hospital-password-spray. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
EV=security.jsonl
# spraying = one source, many DIFFERENT accounts
ip=$(jq -r 'select(.EventID==4625) | [.IpAddress, .TargetUserName] | @tsv' "$EV" | sort -u | cut -f1 | sort | uniq -c | sort -rn | head -n1 | awk '{print $2}')
echo "spray_ip=$ip"
echo "sprayed_accounts=$(jq -r --arg ip "$ip" 'select(.EventID==4625 and .IpAddress==$ip) | .TargetUserName' "$EV" | sort -u | wc -l | tr -d ' ')"
user=$(jq -r --arg ip "$ip" 'select(.EventID==4624 and .IpAddress==$ip) | .TargetUserName' "$EV" | head -n1)
echo "compromised_account=$user"
new=$(jq -r --arg u "$user" 'select(.EventID==4720 and .SubjectUserName==$u) | .TargetUserName' "$EV" | head -n1)
echo "new_account=$new"
img=$(jq -r --arg u "$new" 'select(.EventID==4688 and .SubjectUserName==$u and (.CommandLine|test("-ma "))) | .NewProcessName' "$EV" | head -n1)
echo "dump_tool=${img##*\\}"
