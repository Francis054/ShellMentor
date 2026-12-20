#!/usr/bin/env bash
# Reference solution for soc-kentekart-weblog-triage. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
LOG=access.log
ip=$(awk '$9==404 {print $1}' "$LOG" | sort | uniq -c | sort -rn | head -n1 | awk '{print $2}')
echo "scanner_ip=$ip"
tool=$(grep "^$ip " "$LOG" | awk -F'"' '{print $6}' | grep -oE '\(([A-Za-z]+)/[0-9.]+\)' | head -n1 | tr -d '()' | cut -d/ -f1 | tr 'A-Z' 'a-z')
echo "scanner_tool=$tool"
echo "top_404_path=$(awk '$9==404 {print $7}' "$LOG" | sort | uniq -c | sort -rn | head -n1 | awk '{print $2}')"
sqli=$(grep -iE 'union|%27|select' "$LOG" | awk '{print $1}' | sort | uniq -c | sort -rn | head -n1 | awk '{print $2}')
echo "sqli_ip=$sqli"
url=$(grep "^$sqli " "$LOG" | grep -i 'union' | awk '$9==200' | sort -k10,10n | tail -n1 | awk '{print $7}')
dec=$(python3 -c 'import sys,urllib.parse;print(urllib.parse.unquote(sys.argv[1]))' "$url")
echo "dumped_table=$(grep -oiE 'from [a-z0-9_.]+' <<<"$dec" | awk '{print $2}')"
