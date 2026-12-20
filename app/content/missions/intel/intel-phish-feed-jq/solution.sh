#!/usr/bin/env bash
# Reference solution for intel-phish-feed-jq. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
F=phish-feed.json
echo "unique_urls=$(jq '[.entries[].url] | unique | length' "$F")"
echo "top_brand=$(jq -r '[.entries[] | {brand, url}] | unique | group_by(.brand)
  | map({b: .[0].brand, n: length}) | sort_by(.n) | last | .b' "$F")"
echo "top_asn=$(jq -r '[.entries[] | {a: .hosting.asn, d: (.url | split("/")[2])}] | unique
  | group_by(.a) | map({a: .[0].a, n: length}) | sort_by(.n) | last | .a' "$F")"
echo "first_kente_host=$(jq -r '[.entries[] | select(.brand == "Kente Savings & Loans")]
  | sort_by(.first_seen) | first | .url | split("/")[2]' "$F")"
echo "newest_kit=$(jq -r '.entries | group_by(.kit)
  | map({k: .[0].kit, first: (map(.first_seen) | min)}) | sort_by(.first) | last | .k' "$F")"
