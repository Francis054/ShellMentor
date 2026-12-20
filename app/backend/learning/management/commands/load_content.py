"""Import or update the curriculum and practice scenarios from CONTENT_DIR.

  content/tracks/<module>/track.yaml         slug, title, summary, order
  content/tracks/<module>/NN-<slug>.md       YAML front matter + Markdown body
  content/scenarios/<kind>/<slug>.yaml       practice scenarios

Idempotent: re-running updates in place, keeps learner progress.
"""
from pathlib import Path

import yaml
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from common.modules import MODULES
from learning.models import Lesson, Question, Track


def split_front_matter(text: str) -> tuple[dict, str]:
    if not text.startswith("---"):
        raise ValueError("missing front matter")
    _, fm, body = text.split("---", 2)
    return yaml.safe_load(fm) or {}, body.strip()


class Command(BaseCommand):
    help = "Load lessons, quizzes, practice scenarios and hands-on missions from the content directory."

    def handle(self, *args, **opts):
        root = Path(settings.CONTENT_DIR)
        if not root.is_dir():
            raise CommandError(f"Content directory not found: {root}")
        with transaction.atomic():
            n_lessons = self._tracks(root / "tracks")
            from practice.loader import load_scenarios

            n_scen = load_scenarios(root / "scenarios")
            from labs.missions import load_missions

            n_miss = load_missions(root / "missions") if (root / "missions").is_dir() else 0
        self.stdout.write(self.style.SUCCESS(
            f"Loaded {n_lessons} lessons, {n_scen} scenarios and {n_miss} missions from {root}"))

    def _tracks(self, base: Path) -> int:
        count = 0
        for tdir in sorted(p for p in base.iterdir() if p.is_dir()):
            meta = yaml.safe_load((tdir / "track.yaml").read_text())
            module = meta["module"]
            if module not in MODULES:
                raise CommandError(f"{tdir}: unknown module {module}")
            track, _ = Track.objects.update_or_create(slug=meta["slug"], defaults={
                "module": module, "title": meta["title"], "summary": meta.get("summary", ""),
                "order": meta.get("order", 0)})
            for order, f in enumerate(sorted(tdir.glob("*.md")), start=1):
                fm, body = split_front_matter(f.read_text())
                lesson, _ = Lesson.objects.update_or_create(slug=fm["slug"], defaults={
                    "track": track, "title": fm["title"], "order": order, "minutes": fm.get("minutes", 15),
                    "objectives": fm.get("objectives", []), "body_md": body, "try_it": fm.get("try_it")})
                keys = []
                for qi, q in enumerate(fm.get("quiz", []), start=1):
                    key = q.get("key") or f"q{qi}"
                    keys.append(key)
                    kind = "mcq" if "choices" in q else "short"
                    if kind == "mcq" and not (0 <= q["answer"] < len(q["choices"])):
                        raise CommandError(f"{f}: question {key} answer index out of range")
                    Question.objects.update_or_create(lesson=lesson, key=key, defaults={
                        "order": qi, "kind": kind, "prompt": q["prompt"], "choices": q.get("choices", []),
                        "answer": q.get("answer"), "rubric": q.get("rubric", ""),
                        "explanation": q.get("explanation", ""), "points": q.get("points", 1 if kind == "mcq" else 2)})
                lesson.questions.exclude(key__in=keys).delete()
                count += 1
        return count
