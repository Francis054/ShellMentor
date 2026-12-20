import json
import logging
from collections.abc import Callable, Iterator

from django.http import StreamingHttpResponse
from rest_framework.renderers import BaseRenderer

from .providers import LLMError

log = logging.getLogger(__name__)


def event(obj: dict) -> str:
    return f"data: {json.dumps(obj)}\n\n"


def sse_response(gen: Callable[[], Iterator[dict]]) -> StreamingHttpResponse:
    """Stream dict events. LLM errors become an {"error"} event, never a stack trace."""

    def body():
        try:
            for obj in gen():
                yield event(obj)
        except LLMError as exc:
            yield event({"error": str(exc)})
        except Exception:  # noqa: BLE001 — the stream must end cleanly
            log.exception("stream failed")
            yield event({"error": "Something went wrong while streaming the answer."})

    resp = StreamingHttpResponse(body(), content_type="text/event-stream")
    resp["Cache-Control"] = "no-cache"
    resp["X-Accel-Buffering"] = "no"
    return resp


class EventStreamRenderer(BaseRenderer):
    """Lets DRF accept `Accept: text/event-stream` (the browser's SSE requests).
    Streaming views return a StreamingHttpResponse directly; this only renders
    an error a view raises before streaming, as one SSE event."""

    media_type = "text/event-stream"
    format = "sse"
    charset = "utf-8"

    def render(self, data, accepted_media_type=None, renderer_context=None):
        if data is None:
            return b""
        if isinstance(data, dict) and "detail" in data:
            data = {"error": str(data["detail"])}
        return event(data if isinstance(data, dict) else {"error": str(data)}).encode()
