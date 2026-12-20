#!/usr/bin/env bash
# Reference solution for forensics-browser-carve. Prints key=answer lines.
set -eu  # no pipefail: `head`/`awk exit` closing a pipe early must not abort
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cp History "$T/History"   # query a copy so the evidence is never touched
Q() { sqlite3 -readonly "$T/History" "$1"; }
dom=$(Q "SELECT url FROM urls;" | awk -F/ '{print $3}' | sort -u | grep akomabank | grep -vx 'www.akomabank.example' | head -n1)
echo "phishing_domain=$dom"
echo "first_visit_utc=$(Q "SELECT datetime(min(v.visit_time)/1000000 - 11644473600, 'unixepoch') FROM visits v JOIN urls u ON u.id = v.url WHERE u.url LIKE '%://$dom/%';")"
did=$(Q "SELECT id FROM downloads_url_chains WHERE url LIKE '%://$dom/%' LIMIT 1;")
path=$(Q "SELECT target_path FROM downloads WHERE id = $did;")
echo "download_name=${path##*\\}"
want=$(Q "SELECT lower(hex(hash)) FROM downloads WHERE id = $did;")
off=$(python3 - "$want" "$T/carved.zip" <<'PY'
import hashlib, re, struct, sys
want, out = sys.argv[1], sys.argv[2]
b = open("unalloc.bin", "rb").read()
for m in re.finditer(rb"PK\x03\x04", b):
    e = b.find(b"PK\x05\x06", m.start())
    if e < 0:
        continue
    end = e + 22 + struct.unpack("<H", b[e + 20:e + 22])[0]
    if hashlib.sha256(b[m.start():end]).hexdigest() == want:
        open(out, "wb").write(b[m.start():end])
        print(m.start())
        break
PY
)
echo "zip_offset=$off"
echo "payload_flag=$(unzip -p "$T/carved.zip" '*.js' | grep -o 'DHGH{[^}]*}' | head -n1)"
