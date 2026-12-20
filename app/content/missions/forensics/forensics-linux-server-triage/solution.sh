#!/usr/bin/env bash
# Reference solution for forensics-linux-server-triage. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
cd sikapay-web01
shell=$(grep -rlE 'system\(|eval\(|base64_decode\(' var/www | grep '/uploads/' | head -n1)
name=$(basename "$shell")
echo "webshell_file=$name"
echo "attacker_ip=$(grep -F "/uploads/$name" var/log/nginx/access.log | awk '{print $1}' | sort -u | head -n1)"
script=$(grep -hv '^#' var/spool/cron/crontabs/www-data | grep -o '/[^ ]*\.sh' | head -n1)
echo "persistence_script=$script"
bin=$(sed -n 's/^W=//p' ".$script")
echo "c2_url=$(strings -n 8 ".$bin" | grep -o 'http://[^ ]*' | head -n1)"
pw=$(grep -F "/uploads/$name?c=" var/log/nginx/access.log | sed -E 's/.*\?c=([^ ]*) .*/\1/' | python3 -c '
import sys, base64, urllib.parse
for l in sys.stdin:
    print(base64.b64decode(urllib.parse.unquote(l.strip())).decode())' | grep chpasswd | sed -E "s/.*:([^']*)'.*/\1/")
echo "backdoor_password=$pw"
