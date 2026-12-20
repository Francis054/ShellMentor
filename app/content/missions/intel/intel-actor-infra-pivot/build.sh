#!/usr/bin/env bash
# Builds the OkadaRAT evidence: harmless binary samples, a WHOIS export and a TLS scan export.
# Deterministic: fixed random seed, fixed data, no network. The samples contain only
# random bytes and strings; they are not executable programs.
set -euo pipefail
umask 022
python3 - <<'PY'
import hashlib, json, os, random

rng = random.Random(5051)
MARK = b"okada::beacon"
def stub(k):   # config decoder stub: mov al,[esi+ecx]; xor al,KEY; mov [esi+ecx],al; inc esi; cmp esi,ecx; jb
    return bytes([0x8A, 0x04, 0x0E, 0x34, k, 0x88, 0x04, 0x0E, 0x46, 0x3B, 0xF1, 0x72, 0xF3])
def xor(b, k): return bytes(c ^ k for c in b)
def wide(s): return s.encode("utf-16-le")

# kind: real = stub + encoded marker; stubonly; xoronly; plain = stub + clear-text marker
S = [
    ("real",     "okd-sync.example"),
    ("stubonly", "tilapia-net.example"),
    ("xoronly",  "boda-gate.example"),
    ("real",     "trotro-update.example"),
    ("plain",    "sandbox-test.example"),
    ("real",     "kayayo-cdn.example"),
    ("stubonly", "plantain-cdn.example"),
    ("xoronly",  "boda-gate.example"),
    ("real",     "okd-sync.example"),
    ("plain",    "sandbox-test.example"),
    ("stubonly", "tilapia-net.example"),
    ("xoronly",  "okro-stats.example"),
    ("real",     "chalewote-api.example"),
    ("stubonly", "plantain-cdn.example"),
    ("none",     "agent-portal.example"),
    ("none",     "plantain-cdn.example"),
]
os.makedirs("samples", exist_ok=True)
for i, (kind, c2) in enumerate(S, 1):
    k = rng.randint(1, 255)
    parts = []
    if kind in ("real", "stubonly", "plain"):
        parts.append(stub(k))
    if kind in ("real", "xoronly"):
        parts.append(xor(MARK, k if kind == "real" else rng.randint(1, 255)))
    if kind == "plain":
        parts.append(MARK)
    parts.append(wide("https://%s/gate" % c2))
    parts.append(b"Mozilla/5.0 (Windows NT 10.0; Win64; x64)\x00")
    size = rng.randint(6000, 9000)
    body = bytearray(rng.getrandbits(8) for _ in range(size))
    body[0:2] = b"MZ"
    pos = 256
    for p in parts:
        pos += rng.randint(64, 900)
        body[pos:pos + len(p)] = p
        pos += len(p)
    with open("samples/sample_%02d.bin" % i, "wb") as f:
        f.write(bytes(body))

E = "trotro.admin" + "@" + "mailbox.example"
def reg(name, org, email, country="GH"):
    return {"name": name, "organization": org, "email": email, "country": country}
priv = reg("REDACTED FOR PRIVACY", "Privacy service (fictional)", "REDACTED FOR PRIVACY", "ZZ")
actor = reg("Kwesi Trotro", "", E)
W = [
    ("okd-sync.example",       "Kumasi Names Ltd", "2026-08-02", actor),
    ("trotro-update.example",  "Kumasi Names Ltd", "2026-08-02", actor),
    ("kayayo-cdn.example",     "Harbour Registrar", "2026-08-19", priv),
    ("chalewote-api.example",  "Kumasi Names Ltd", "2026-09-07", actor),
    ("jollof-stats.example",   "Kumasi Names Ltd", "2026-09-07", actor),
    ("kelewele-mail.example",  "Harbour Registrar", "2026-10-11", actor),
    ("abokyi-files.example",   "Kumasi Names Ltd", "2026-11-03", actor),
    ("waakye-cloud.example",   "Harbour Registrar", "2026-07-21", reg("Kwesi Trotro", "", "trotro.admin" + "@" + "mailbox-mail.example")),
    ("fufu-relay.example",     "Harbour Registrar", "2026-07-25", reg("K. Trotro", "", "trotro.admin" + "@" + "mailbox-mail.example")),
    ("banku-sync.example",     "Kumasi Names Ltd", "2026-06-30", reg("Kwesi T.", "", "trotro_admin" + "@" + "mailbox.example")),
    ("tilapia-net.example",    "Coastline Domains", "2025-03-14", reg("Ama Mensah", "Tilapia Networks", "noc" + "@" + "greenmail.example")),
    ("plantain-cdn.example",   "Coastline Domains", "2025-05-02", reg("Ama Mensah", "Plantain CDN", "noc" + "@" + "greenmail.example")),
    ("okro-stats.example",     "Coastline Domains", "2025-09-12", reg("Ama Mensah", "Okro Stats", "noc" + "@" + "greenmail.example")),
    ("boda-gate.example",      "Harbour Registrar", "2026-04-18", reg("Musa Boda", "", "boda.ops" + "@" + "mailbox.example")),
    ("sandbox-test.example",   "Kumasi Names Ltd", "2024-01-09", reg("Research Lab", "Volta Malware Lab", "lab" + "@" + "vml.example")),
    ("agent-portal.example",   "Kumasi Names Ltd", "2023-11-27", reg("IT Desk", "Sika Telecom", "hostmaster" + "@" + "sikatel.example")),
    ("sikatel.example",        "Kumasi Names Ltd", "2019-02-11", reg("IT Desk", "Sika Telecom", "hostmaster" + "@" + "sikatel.example")),
    ("akoma-bank.example",     "Harbour Registrar", "2018-06-01", reg("Network Team", "Akoma Rural Bank", "dns" + "@" + "akoma-bank.example")),
    ("kente-shop.example",     "Coastline Domains", "2022-12-12", priv),
    ("adinkra-news.example",   "Harbour Registrar", "2021-04-04", reg("Yaa Asantewaa", "Adinkra Media", "web" + "@" + "adinkra-news.example")),
    ("gari-market.example",    "Coastline Domains", "2026-10-30", priv),
    ("shito-delivery.example", "Kumasi Names Ltd", "2025-08-08", reg("Kojo Mensah", "Shito Delivery", "kojo" + "@" + "greenmail.example")),
]
rng.shuffle(W)
whois = []
for d, r, c, g in W:
    whois.append({"domain": d, "registrar": r, "created": c, "registrant": g,
                  "name_servers": ["ns1.%s" % ("parkdns.example" if g is actor else d),
                                   "ns2.%s" % ("parkdns.example" if g is actor else d)]})
with open("whois.json", "w") as f:
    json.dump({"source": "WHOIS export (fictional training data)", "records": whois}, f, indent=2)
    f.write("\n")

def fp(seed): return hashlib.sha256(seed.encode()).hexdigest()
F = fp("okada-panel-selfsigned-2026")
G = fp("okada-panel-copycat")
def cert(sha, cn, issuer, nb, na):
    return {"sha256": sha, "subject_cn": cn, "issuer_cn": issuer, "not_before": nb, "not_after": na,
            "self_signed": cn == issuer}
CF = cert(F, "okada-panel", "okada-panel", "2026-07-30T00:00:00Z", "2036-07-27T00:00:00Z")
CG = cert(G, "okada-panel", "okada-panel", "2026-05-01T00:00:00Z", "2027-05-01T00:00:00Z")
def ca(dom, n): return cert(fp("ca-" + dom + str(n)), dom, "Fictional Trust CA R3", "2026-10-01T00:00:00Z", "2026-12-30T00:00:00Z")
T = [
    ("198.51.100.41", 8443, ["okd-sync.example"], CF),
    ("198.51.100.42", 8443, ["trotro-update.example"], CF),
    ("203.0.113.66",  8443, ["kayayo-cdn.example"], CF),
    ("198.51.100.57", 8443, ["chalewote-api.example", "jollof-stats.example"], CF),
    ("203.0.113.80",  443,  ["kelewele-mail.example"], ca("kelewele-mail.example", 1)),
    ("198.51.100.61", 8443, ["abokyi-files.example"], CF),
    ("192.0.2.77",    8443, [], CF),
    ("203.0.113.150", 8443, [], CG),
    ("100.64.9.15",   443,  ["waakye-cloud.example"], CG),
    ("100.64.9.16",   443,  ["fufu-relay.example"], ca("fufu-relay.example", 1)),
    ("192.0.2.120",   443,  ["tilapia-net.example"], ca("tilapia-net.example", 1)),
    ("192.0.2.121",   443,  ["plantain-cdn.example", "okro-stats.example"], ca("plantain-cdn.example", 1)),
    ("203.0.113.12",  443,  ["boda-gate.example"], ca("boda-gate.example", 1)),
    ("192.0.2.30",    443,  [], ca("default", 1)),
    ("198.51.100.200", 443, ["sikatel.example", "agent-portal.example"], ca("sikatel.example", 1)),
    ("198.51.100.201", 443, ["akoma-bank.example"], ca("akoma-bank.example", 1)),
    ("100.64.9.30",   443,  ["kente-shop.example", "gari-market.example"], ca("kente-shop.example", 1)),
    ("100.64.9.31",   443,  ["adinkra-news.example"], ca("adinkra-news.example", 1)),
    ("192.0.2.31",    443,  ["shito-delivery.example"], ca("shito-delivery.example", 1)),
    ("192.0.2.32",    443,  [], ca("default", 2)),
]
rng.shuffle(T)
scan = [{"ip": ip, "port": port, "hostnames": h, "scanned_at": "2026-12-12", "certificate": c}
        for ip, port, h, c in T]
with open("tls-scan.json", "w") as f:
    json.dump({"source": "Internet-wide TLS scan export (fictional training data)", "results": scan}, f, indent=2)
    f.write("\n")
PY
chmod 0644 whois.json tls-scan.json samples/*
