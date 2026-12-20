#!/usr/bin/env bash
# Builds phish-feed.json: a fictional feed of phishing URLs that impersonate Ghanaian banks.
# Deterministic: fixed random seed, fixed timestamps, no network.
set -euo pipefail
umask 022
python3 - <<'PY'
import json, random
from datetime import datetime, timedelta, timezone

rng = random.Random(20261117)
ASN = {
    64500: ("Harbour Hosting Ltd", "198.51.100."),
    64501: ("Coastline VPS", "203.0.113."),
    64502: ("BlueKente Cloud", "192.0.2."),
    64503: ("Savannah Datacenter", "100.64.12."),
    64504: ("FreeSiteBuilder Networks", "100.64.40."),
}
# domain, brand, asn, number of URLs, kit
D = [
    ("voltamomo-verify.example",    "Volta MoMo", 64504, 4, "MoMoPhish v2"),
    ("momo-volta-bonus.example",    "Volta MoMo", 64504, 4, "MoMoPhish v2"),
    ("volta-wallet-pin.example",    "Volta MoMo", 64501, 2, "MoMoPhish v2"),
    ("secure-voltamomo.example",    "Volta MoMo", 64502, 1, "GhPanel 1.4"),
    ("voltamomo-promo.example",     "Volta MoMo", 64503, 1, "MoMoPhish v2"),
    ("volta-cashout.example",       "Volta MoMo", 64502, 1, "SikaKit"),
    ("vmomo-refund.example",        "Volta MoMo", 64501, 1, "GhPanel 1.4"),
    ("akoma-online-login.example",  "Akoma Rural Bank", 64504, 4, "BankBox"),
    ("akomabank-secure.example",    "Akoma Rural Bank", 64500, 1, "BankBox"),
    ("akoma-ibank.example",         "Akoma Rural Bank", 64500, 1, "KenteKit"),
    ("akoma-update.example",        "Akoma Rural Bank", 64501, 2, "BankBox"),
    ("akoma-verify-acct.example",   "Akoma Rural Bank", 64502, 3, "GhPanel 1.4"),
    ("kente-savings-login.example", "Kente Savings & Loans", 64500, 1, "KenteKit"),
    ("kentesavings-online.example", "Kente Savings & Loans", 64500, 1, "KenteKit"),
    ("kente-loans-apply.example",   "Kente Savings & Loans", 64503, 3, "KenteKit"),
    ("ksl-secure.example",          "Kente Savings & Loans", 64502, 2, "BankBox"),
    ("kente-otp.example",           "Kente Savings & Loans", 64501, 2, "GhPanel 1.4"),
    ("adinkra-cb-login.example",    "Adinkra Commercial Bank", 64500, 1, "BankBox"),
    ("adinkrabank-verify.example",  "Adinkra Commercial Bank", 64504, 4, "GhPanel 1.4"),
    ("adinkra-token.example",       "Adinkra Commercial Bank", 64503, 3, "KenteKit"),
    ("sankofa-online.example",      "Sankofa Bank", 64500, 1, "BankBox"),
    ("sankofabank-alert.example",   "Sankofa Bank", 64501, 3, "MoMoPhish v2"),
    ("sankofa-pin-reset.example",   "Sankofa Bank", 64503, 2, "SikaKit"),
]
PATHS = ["/login", "/verify", "/momo/pin", "/secure/update", "/account/unlock",
         "/otp", "/kyc/confirm", "/promo/claim", "/refund", "/index.php"]
base = datetime(2026, 11, 1, 0, 0, tzinfo=timezone.utc)
def ts(dt): return dt.strftime("%Y-%m-%dT%H:%M:%SZ")

urls = []
for dom, brand, asn, n, kit in D:
    ip = ASN[asn][1] + str(rng.randint(10, 250))
    for p in rng.sample(PATHS, n):
        scheme = rng.choice(["https", "https", "http"])
        fs = base + timedelta(minutes=rng.randint(0, 36 * 24 * 60))   # 1 Nov .. 7 Dec
        urls.append(dict(url=f"{scheme}://{dom}{p}", brand=brand, domain=dom, asn=asn,
                         ip=ip, kit=kit, first_seen=fs))

def first(dom):
    return [u for u in urls if u["domain"] == dom][0]
# Earliest Kente Savings URL
first("ksl-secure.example")["first_seen"] = datetime(2026, 10, 28, 6, 41, tzinfo=timezone.utc)
# SikaKit is new: only seen from 8 December
for u in urls:
    if u["kit"] == "SikaKit":
        u["first_seen"] = datetime(2026, 12, 8, 9, 0, tzinfo=timezone.utc) + timedelta(minutes=rng.randint(0, 4 * 24 * 60))
# The single newest entry belongs to an old kit
first("akoma-update.example")["first_seen"] = datetime(2026, 12, 14, 19, 2, tzinfo=timezone.utc)

REPORTERS = ["bank-soc", "momo-fraud-desk", "public-report", "vsg-partner", "telco-sms-filter"]
entries = []
for u in urls:
    entries.append(u)
# Duplicate reports of the same URL (same URL, new report)
dups = [u for u in urls if u["brand"] == "Akoma Rural Bank"][:6] + \
       [u for u in urls if u["brand"] == "Volta MoMo"][:1] + \
       [u for u in urls if u["brand"] == "Kente Savings & Loans"][:1]
entries += dups
rng.shuffle(entries)

out = []
for i, u in enumerate(entries, 1):
    seen = u["first_seen"]
    out.append({
        "id": "PF-%05d" % (1000 + i * 7),
        "url": u["url"],
        "brand": u["brand"],
        "first_seen": ts(seen),
        "reported_by": rng.choice(REPORTERS),
        "status": rng.choice(["online", "online", "offline"]),
        "kit": u["kit"],
        "hosting": {"ip": u["ip"], "asn": u["asn"], "as_org": ASN[u["asn"]][0], "country": "ZZ"},
    })
feed = {"feed": "VSG phishing URL feed (fictional training data)",
        "generated": "2026-12-15T06:00:00Z", "count": len(out), "entries": out}
with open("phish-feed.json", "w") as f:
    json.dump(feed, f, indent=2)
    f.write("\n")
PY
chmod 0644 phish-feed.json
