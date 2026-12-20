#!/usr/bin/env bash
# Reference solution for soc-momo-ssh-bruteforce. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
LOG=auth.log
ip=$(grep 'Failed password' "$LOG" | grep -oE 'from [0-9.]+' | awk '{print $2}' | sort | uniq -c | sort -rn | head -n1 | awk '{print $2}')
echo "attacker_ip=$ip"
echo "failed_count=$(grep 'Failed password' "$LOG" | grep -c "from $ip ")"
line=$(grep 'Accepted password' "$LOG" | grep "from $ip " | head -n1)
user=$(awk '{for(i=1;i<=NF;i++) if($i=="for"){print $(i+1); exit}}' <<<"$line")
echo "compromised_user=$user"
echo "success_time=$(awk '{print $3}' <<<"$line")"
echo "file_read=$(grep 'sudo\[' "$LOG" | grep "^.*: $user :" | grep -o 'COMMAND=.*' | awk '{print $2}' | head -n1)"
