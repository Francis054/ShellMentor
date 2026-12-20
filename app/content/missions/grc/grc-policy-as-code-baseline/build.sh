#!/usr/bin/env bash
# Build step for grc-policy-as-code-baseline: create each host's TLS certificate.
# Offline. The keys are random, but every fact the mission asks about (key size,
# validity dates, subject) is fixed. Private keys are thrown away.
set -eu
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
#        host           bits  notBefore        notAfter
while read -r host bits nb na; do
  out="hosts/$host/etc/nginx/tls"
  mkdir -p "$out"
  openssl req -x509 -newkey "rsa:$bits" -nodes -sha256 \
    -keyout "$tmp/$host.key" -out "$out/server.crt" \
    -subj "/C=GH/L=Tema/O=Tema Harbour Logistics/CN=$host.thl.example" \
    -set_serial "0x$(printf '%s' "$host" | sha256sum | cut -c1-16)" \
    -not_before "$nb" -not_after "$na" 2>/dev/null
  rm -f "$tmp/$host.key"
done <<'HOSTS'
thl-web01     2048  20250930000000Z  20260930235959Z
thl-web02     3072  20260701000000Z  20270630235959Z
thl-db01      1024  20260401000000Z  20270331235959Z
thl-app01     2048  20261201000000Z  20271130235959Z
thl-bastion01 2048  20260115000000Z  20280115235959Z
HOSTS
chmod -R a+rX hosts
