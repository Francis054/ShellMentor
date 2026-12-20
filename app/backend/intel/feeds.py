"""Fetch and normalise public feeds. Only public URLs are requested; no user data
leaves the server. Every parser is pure (bytes in, dicts out) so it is tested
against recorded fixtures."""
from __future__ import annotations

import html
import json
import re
from datetime import datetime, timedelta
from datetime import timezone as dt_tz

import feedparser
import httpx
from django.utils import timezone

from .models import FeedItem, FeedSource

UA = "ShellMentor-feedreader/1.0 (+self-hosted learning platform)"
TAG_RE = re.compile(r"<[^>]+>")
CVE_RE = re.compile(r"CVE-\d{4}-\d{4,7}")

# keyword -> tag. Tags link news to modules and give the trend radar its axes.
KEYWORDS = {
    "ransomware": "ransomware", "phishing": "phishing", "supply chain": "supply-chain",
    "zero-day": "zero-day", "0-day": "zero-day", "sql injection": "sqli", "remote code execution": "rce",
    "privilege escalation": "privesc", "authentication bypass": "auth-bypass", "data breach": "data-breach",
    "ddos": "ddos", "botnet": "botnet", "infostealer": "infostealer", "stealer": "infostealer",
    "vpn": "edge-device", "firewall": "edge-device", "router": "edge-device", "cloud": "cloud",
    "kubernetes": "cloud", "container": "cloud", " ai ": "ai", "llm": "ai", "artificial intelligence": "ai", "mobile money": "fintech",
    "bank": "fintech", "telecom": "telecom", "africa": "africa", "ghana": "ghana", "nigeria": "africa",
    "compliance": "grc", "regulation": "grc", "gdpr": "grc", "fine": "grc", "forensic": "forensics",
    "github": "devsecops", "npm": "devsecops", "pypi": "devsecops", "secret": "devsecops",
    "apt": "apt", "nation-state": "apt", "espionage": "apt",
}
TAG_MODULE = {
    "sqli": "pentest", "rce": "pentest", "auth-bypass": "pentest", "privesc": "pentest", "zero-day": "pentest",
    "edge-device": "pentest", "ransomware": "soc", "phishing": "soc", "infostealer": "soc", "botnet": "soc",
    "ddos": "soc", "apt": "intel", "data-breach": "grc", "grc": "grc", "forensics": "forensics",
    "supply-chain": "devsecops", "devsecops": "devsecops", "cloud": "devsecops",
}


def clean(text: str, limit: int = 1500) -> str:
    text = html.unescape(TAG_RE.sub(" ", text or ""))
    return re.sub(r"\s+", " ", text).strip()[:limit]


def tag(text: str) -> list[str]:
    low = f" {text.lower()} "
    tags = sorted({t for k, t in KEYWORDS.items() if k in low})
    mods = sorted({TAG_MODULE[t] for t in tags if t in TAG_MODULE})
    return tags + [f"module:{m}" for m in mods]


def parse_kev(raw: bytes) -> list[dict]:
    out = []
    for v in json.loads(raw).get("vulnerabilities", []):
        added = datetime.strptime(v["dateAdded"], "%Y-%m-%d").replace(tzinfo=dt_tz.utc)
        text = f"{v.get('vulnerabilityName', '')} {v.get('shortDescription', '')}"
        tags = tag(text) + (["ransomware-known"] if v.get("knownRansomwareCampaignUse") == "Known" else [])
        out.append({
            "guid": v["cveID"], "title": v.get("vulnerabilityName") or v["cveID"],
            "url": f"https://nvd.nist.gov/vuln/detail/{v['cveID']}",
            "summary": clean(f"{v.get('shortDescription', '')} Required action: {v.get('requiredAction', '')}"),
            "published_at": added, "cve_id": v["cveID"], "vendor": clean(v.get("vendorProject", ""), 120),
            "severity": "critical", "tags": tags,
        })
    return out


def parse_nvd(raw: bytes) -> list[dict]:
    out = []
    for wrap in json.loads(raw).get("vulnerabilities", []):
        c = wrap.get("cve", {})
        desc = next((d["value"] for d in c.get("descriptions", []) if d.get("lang") == "en"), "")
        sev = ""
        metrics = c.get("metrics", {})
        for key in ("cvssMetricV40", "cvssMetricV31", "cvssMetricV30"):
            if metrics.get(key):
                sev = (metrics[key][0].get("cvssData", {}).get("baseSeverity") or "").lower()
                break
        pub = datetime.fromisoformat(c.get("published", "1970-01-01T00:00:00").replace("Z", "+00:00"))
        if pub.tzinfo is None:
            pub = pub.replace(tzinfo=dt_tz.utc)
        out.append({
            "guid": c.get("id", ""), "title": f"{c.get('id', '')}: {clean(desc, 140)}",
            "url": f"https://nvd.nist.gov/vuln/detail/{c.get('id', '')}", "summary": clean(desc),
            "published_at": pub, "cve_id": c.get("id", ""), "vendor": "", "severity": sev, "tags": tag(desc),
        })
    return out


def parse_rss(raw: bytes) -> list[dict]:
    feed = feedparser.parse(raw)
    out = []
    for e in feed.entries[:50]:
        when = e.get("published_parsed") or e.get("updated_parsed")
        pub = datetime(*when[:6], tzinfo=dt_tz.utc) if when else timezone.now()
        title = clean(e.get("title", ""), 500)
        summary = clean(e.get("summary", ""))
        link = e.get("link", "")
        if not link.startswith(("https://", "http://")):
            link = ""
        cves = CVE_RE.findall(f"{title} {summary}")
        out.append({
            "guid": (e.get("id") or link or title)[:500], "title": title, "url": link, "summary": summary,
            "published_at": pub, "cve_id": cves[0] if cves else "", "vendor": "", "severity": "",
            "tags": tag(f"{title} {summary}"),
        })
    return out


PARSERS = {"kev": parse_kev, "cve": parse_nvd, "news": parse_rss, "advisory": parse_rss}


def source_url(src: FeedSource) -> str:
    if src.kind == "cve":
        end = timezone.now()
        start = end - timedelta(days=3)
        fmt = "%Y-%m-%dT%H:%M:%S.000"
        sep = "&" if "?" in src.url else "?"
        return f"{src.url}{sep}pubStartDate={start.strftime(fmt)}&pubEndDate={end.strftime(fmt)}&resultsPerPage=200"
    return src.url


def fetch_source(src: FeedSource) -> int:
    """Fetch one source and upsert its items. Returns the number of new items."""
    try:
        r = httpx.get(source_url(src), headers={"User-Agent": UA}, timeout=60, follow_redirects=True)
        r.raise_for_status()
        items = PARSERS[src.kind](r.content)
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        src.last_error = f"{exc.__class__.__name__}: {str(exc)[:200]}"
        src.last_fetched_at = timezone.now()
        src.save(update_fields=["last_error", "last_fetched_at"])
        return 0
    if src.kind == "kev":
        items = sorted(items, key=lambda i: i["published_at"], reverse=True)[:150]
    new = 0
    for it in items:
        if not it["guid"]:
            continue
        guid = it.pop("guid")
        _, created = FeedItem.objects.update_or_create(source=src, guid=guid, defaults={**it, "kind": src.kind})
        new += int(created)
    src.last_error = ""
    src.last_fetched_at = timezone.now()
    src.save(update_fields=["last_error", "last_fetched_at"])
    return new
