from collections import Counter
from datetime import timedelta

from django.utils import timezone

from llm import providers

from .models import Digest, FeedItem

SYSTEM = (
    "You are the head of threat intelligence writing a daily industry briefing for cybersecurity learners in "
    "Ghana (students, junior SOC analysts, pentesters, GRC staff). " + providers.FENCE_RULE + " "
    "Write Markdown with exactly these sections:\n"
    "## What changed\n3-5 bullets on the most important items, each naming the CVE or campaign.\n"
    "## Why it matters in Ghana\n2-3 bullets linking them to Ghanaian sectors (banks, mobile money, telcos, "
    "government, SMEs) and, where relevant, Act 1038 / Act 843 duties.\n"
    "## What to learn next\nOne bullet per relevant module (pentest, soc, intel, grc, forensics, devsecops) "
    "with a concrete skill to practise.\n"
    "Begin your reply with the line \"## What changed\" — no greeting or preamble. "
    "Only use facts present in the items. Keep it under 350 words."
)


def radar(items) -> dict:
    tags = Counter(t for i in items for t in i.tags if not t.startswith("module:") and t != "ransomware-known")
    vendors = Counter(i.vendor for i in items if i.vendor)
    kinds = Counter(i.kind for i in items)
    return {
        "techniques": [{"name": k, "count": v} for k, v in tags.most_common(8)],
        "vendors": [{"name": k, "count": v} for k, v in vendors.most_common(8)],
        "kinds": [{"name": k, "count": v} for k, v in kinds.most_common()],
    }


def build_digest(day=None) -> Digest | None:
    day = day or timezone.localdate()
    since = timezone.now() - timedelta(days=2)
    items = list(FeedItem.objects.filter(published_at__gte=since).order_by("-published_at")[:60])
    if not items:
        items = list(FeedItem.objects.order_by("-published_at")[:40])
    if not items:
        return None
    rad = radar(items)
    try:
        model = providers.resolve("digest")
    except providers.NoModelChosen:
        return None
    lines = [f"- [{i.kind}] {i.title} ({i.published_at:%Y-%m-%d}){' ' + i.cve_id if i.cve_id else ''}: "
             f"{i.summary[:260]}" for i in items[:40]]
    body = providers.chat(model, [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": "Today's items:\n" + providers.fence("feed_items", "\n".join(lines), 14000)},
    ], temperature=0.3).strip()
    d, _ = Digest.objects.update_or_create(date=day, defaults={"body_md": body, "radar": rad, "model": model})
    return d
