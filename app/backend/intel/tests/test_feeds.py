from pathlib import Path

import pytest

from intel import digest as digest_mod
from intel.feeds import parse_kev, parse_rss, tag
from intel.models import FeedItem, FeedSource

FIX = Path(__file__).parent / "fixtures"


def test_parse_kev_fixture():
    items = parse_kev((FIX / "kev.json").read_bytes())
    assert len(items) == 3
    assert all(i["cve_id"].startswith("CVE-") and i["severity"] == "critical" for i in items)
    assert items[0]["url"].startswith("https://nvd.nist.gov/")


def test_parse_rss_fixture():
    items = parse_rss((FIX / "rss.xml").read_bytes())
    assert len(items) == 2
    assert all(i["title"] and "<" not in i["summary"] for i in items)


def test_tagging_maps_modules():
    t = tag("New ransomware hits a bank in Ghana via VPN zero-day")
    assert {"ransomware", "ghana", "fintech", "edge-device", "zero-day", "module:soc", "module:pentest"} <= set(t)


@pytest.mark.django_db
def test_digest_uses_stubbed_llm(monkeypatch):
    from django.utils import timezone

    from llm.models import LLMSettings

    s = LLMSettings.load()
    s.default_model = "stub"
    s.save()
    src = FeedSource.objects.create(name="t", kind="kev", url="https://example.org/")
    for it in parse_kev((FIX / "kev.json").read_bytes()):
        guid = it.pop("guid")
        it["published_at"] = timezone.now()
        FeedItem.objects.create(source=src, guid=guid, kind="kev", **it)
    seen = {}

    def fake_chat(model, messages, temperature=0.2):
        seen["prompt"] = messages[1]["content"]
        return "## What changed\n- stub"

    monkeypatch.setattr(digest_mod.providers, "chat", fake_chat)
    d = digest_mod.build_digest()
    assert d and d.body_md.startswith("## What changed")
    assert "<<<UNTRUSTED feed_items" in seen["prompt"]
    assert d.radar["kinds"][0] == {"name": "kev", "count": 3}
