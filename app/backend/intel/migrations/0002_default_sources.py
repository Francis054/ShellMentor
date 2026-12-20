from django.db import migrations

SOURCES = [
    ("CISA KEV", "kev", "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", True),
    ("NVD critical CVEs", "cve", "https://services.nvd.nist.gov/rest/json/cves/2.0?cvssV3Severity=CRITICAL", True),
    ("CISA advisories", "advisory", "https://www.cisa.gov/cybersecurity-advisories/all.xml", True),
    ("The Hacker News", "news", "https://feeds.feedburner.com/TheHackersNews", True),
    ("BleepingComputer", "news", "https://www.bleepingcomputer.com/feed/", True),
    ("Krebs on Security", "news", "https://krebsonsecurity.com/feed/", True),
    ("Dark Reading", "news", "https://www.darkreading.com/rss.xml", True),
    # Ghana's Cyber Security Authority publishes advisories on csa.gov.gh but offers no RSS feed
    # today. Point this at a feed URL in the admin once one exists, then enable it.
    ("Ghana CSA advisories", "advisory", "https://www.csa.gov.gh/feed/", False),
]


def add(apps, schema_editor):
    FeedSource = apps.get_model("intel", "FeedSource")
    for name, kind, url, enabled in SOURCES:
        FeedSource.objects.get_or_create(name=name, defaults={"kind": kind, "url": url, "enabled": enabled})


class Migration(migrations.Migration):
    dependencies = [("intel", "0001_initial")]
    operations = [migrations.RunPython(add, migrations.RunPython.noop)]
