from pathlib import Path

import yaml

from .models import Scenario, Task

FIELD_TYPES = {"choice", "text", "number"}


def load_scenarios(base: Path) -> int:
    if not base.is_dir():
        return 0
    count = 0
    for f in sorted(base.glob("*/*.yaml")):
        d = yaml.safe_load(f.read_text())
        kind = f.parent.name
        s, _ = Scenario.objects.update_or_create(slug=d["slug"], defaults={
            "kind": kind, "title": d["title"], "summary": d.get("summary", ""),
            "difficulty": d.get("difficulty", "beginner"), "brief_md": d.get("brief_md", ""),
            "order": d.get("order", 0)})
        keys = []
        for i, t in enumerate(d["tasks"], start=1):
            for fld in t["fields"]:
                if fld["type"] not in FIELD_TYPES:
                    raise ValueError(f"{f}: task {t['key']} field {fld['name']} has bad type")
            keys.append(t["key"])
            Task.objects.update_or_create(scenario=s, key=t["key"], defaults={
                "order": i, "title": t["title"], "prompt": t["prompt"], "data": t.get("data", {}),
                "fields": t["fields"], "expected": t.get("expected", {}), "rubric": t.get("rubric", ""),
                "points": t.get("points", {})})
        s.tasks.exclude(key__in=keys).delete()
        count += 1
    return count
