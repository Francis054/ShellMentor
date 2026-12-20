import logging

from celery import shared_task

from llm.providers import LLMError

from .digest import build_digest
from .feeds import fetch_source
from .models import FeedSource

log = logging.getLogger(__name__)


@shared_task
def fetch_all_feeds() -> int:
    total = 0
    for src in FeedSource.objects.filter(enabled=True):
        total += fetch_source(src)
    log.info("feeds: %s new items", total)
    return total


@shared_task(soft_time_limit=900)
def make_daily_digest() -> bool:
    try:
        return build_digest() is not None
    except LLMError as exc:
        log.warning("digest failed: %s", exc)
        return False


@shared_task
def refresh_and_digest() -> None:
    fetch_all_feeds()
    make_daily_digest()
