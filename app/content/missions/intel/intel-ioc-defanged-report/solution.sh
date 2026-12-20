#!/usr/bin/env bash
# Reference solution for intel-ioc-defanged-report. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
sed -e 's/\[\.\]/./g' -e 's/hxxp/http/g' vsg-flash-2026-117.html > "$T/r.txt"
echo "unique_ipv4=$(grep -oE '\b([0-9]{1,3}\.){3}[0-9]{1,3}\b' "$T/r.txt" | sort -u | wc -l)"
echo "unique_domains=$(grep -oE '[a-z0-9.-]+\.example' "$T/r.txt" | sort -u | wc -l)"
echo "unique_sha256=$(grep -oE '\b[0-9a-f]{64}\b' "$T/r.txt" | sort -u | wc -l)"
echo "top_ip=$(grep -oE '\b([0-9]{1,3}\.){3}[0-9]{1,3}\b' "$T/r.txt" | sort | uniq -c | sort -rn | awk 'NR==1{print $2}')"
echo "stage2_host=$(grep -oE 'https?://[^ "<>]+\.ps1' "$T/r.txt" | sed -E 's#^https?://([^/:]+).*#\1#' | sort -u)"
