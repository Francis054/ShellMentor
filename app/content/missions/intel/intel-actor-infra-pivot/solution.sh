#!/usr/bin/env bash
# Reference solution for intel-actor-infra-pivot. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cat > "$T/okada.yar" <<'YAR'
rule OkadaRAT
{
    strings:
        $stub   = { 8A 04 0E 34 ?? 88 04 0E 46 3B F1 72 F3 }
        $marker = "okada::beacon" xor(0x01-0xff)
    condition:
        $stub and $marker
}
YAR
yara -r "$T/okada.yar" samples | awk '{print $2}' | sort > "$T/hits"
echo "okada_sample_count=$(wc -l < "$T/hits")"
while read -r f; do
  strings -el "$f" | grep -oE 'https?://[^/]+' | sed -E 's#^https?://##'
done < "$T/hits" | sort -u > "$T/c2"
jq -R . "$T/c2" | jq -s . > "$T/c2.json"
email=$(jq -r --slurpfile c2 "$T/c2.json" '.records[] | select(.domain as $d | $c2[0] | index($d))
  | .registrant.email' whois.json | grep '@' | sort | uniq -c | sort -rn | awk 'NR==1{print $2}')
echo "registrant_email=$email"
jq -r --arg e "$email" '.records[] | select(.registrant.email == $e) | .domain' whois.json | sort -u > "$T/cluster"
echo "cluster_domain_count=$(wc -l < "$T/cluster")"
jq -R . "$T/cluster" | jq -s . > "$T/cluster.json"
fp=$(jq -r --slurpfile cl "$T/cluster.json" '.results[] | .certificate.sha256 as $s
  | .hostnames[] | select(. as $h | $cl[0] | index($h)) | $s' tls-scan.json | sort | uniq -c | sort -rn | awk 'NR==1{print $2}')
echo "shared_cert_sha256=$fp"
echo "hidden_server_ip=$(jq -r --arg f "$fp" '.results[] | select(.certificate.sha256 == $f and (.hostnames | length) == 0) | .ip' tls-scan.json)"
