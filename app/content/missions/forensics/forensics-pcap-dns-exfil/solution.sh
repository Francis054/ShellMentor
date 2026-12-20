#!/usr/bin/env bash
# Reference solution for forensics-pcap-dns-exfil. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
P=capture.pcap
pw=$(tshark -r "$P" -Y 'http.request.method == "POST"' -T fields -E separator='|' \
      -e urlencoded-form.key -e urlencoded-form.value | python3 -c '
import sys
k, v = sys.stdin.read().strip().split("|")
print(dict(zip(k.split(","), v.split(",")))["password"])')
echo "leaked_password=$pw"
Q=$(tshark -r "$P" -Y 'dns.flags.response == 0' -T fields -e ip.src -e dns.qry.name)
# parent domain with the most distinct sub-labels
dom=$(awk '{n=split($2,a,"."); print a[n-1]"."a[n]" "$2}' <<<"$Q" | sort -u | awk '{print $1}' | uniq -c | sort -rn | head -n1 | awk '{print $2}')
echo "exfil_domain=$dom"
echo "exfil_host=$(grep -F ".$dom" <<<"$Q" | awk '{print $1}' | sort -u | head -n1)"
echo "exfil_query_count=$(grep -cF ".$dom" <<<"$Q")"
flag=$(grep -F ".$dom" <<<"$Q" | awk '{print $2}' | sort -t. -k1,1n | cut -d. -f2 | tr -d '\n' | xxd -r -p | grep -o 'DHGH{[^}]*}')
echo "exfil_flag=$flag"
