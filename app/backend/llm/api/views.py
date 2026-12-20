import time

from django.conf import settings

from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsInstructor
from audit.models import record
from llm import providers
from llm.models import TASKS, LLMSettings
from llm.sse import sse_response

from .serializers import PullSerializer, SettingsSerializer, TestSerializer


def _settings_payload(s: LLMSettings) -> dict:
    return {
        "default_model": s.default_model,
        "task_models": {t: (s.task_models or {}).get(t, "") for t in TASKS},
        "openai_base_url": s.openai_base_url,
        "ollama_url": s.ollama_url,
        "has_openai_key": bool(s.openai_api_key_enc),
        "openai_key_hint": _key_hint(s),
    }


def _key_hint(s: LLMSettings) -> str:
    from llm.byok import hint
    key = s.openai_api_key()
    return hint(key) if key else ""


def _ollama_sources() -> list[dict]:
    return [
        {"key": "host", "label": "This computer's Ollama", "url": settings.HOST_OLLAMA_URL},
        {"key": "bundled", "label": "Bundled Ollama (Docker)", "url": settings.OLLAMA_URL},
    ]


def _openai_sources() -> list[dict]:
    sources = [{"key": "lmstudio", "label": "LM Studio on this computer", "url": settings.HOST_LMSTUDIO_URL}]
    if settings.FREELLMAPI_URL:  # local edition with the freellmapi service; never the online site
        sources.append({"key": "freellmapi", "label": "FreeLLMAPI (free cloud AI)", "url": settings.FREELLMAPI_URL,
                        "dashboard": settings.FREELLMAPI_DASHBOARD_URL, "needs_key": True})
    return sources


class StatusView(APIView):
    def get(self, request):
        reachable, models, error = providers.list_models()
        s = LLMSettings.load()
        return Response({"reachable": reachable, "error": error, "models": models,
                         "settings": _settings_payload(s), "ollama_effective": s.ollama_base(),
                         "ollama_sources": _ollama_sources(), "openai_sources": _openai_sources()})


class SettingsView(APIView):
    permission_classes = [IsInstructor]

    def put(self, request):
        s = LLMSettings.load()
        ser = SettingsSerializer(s, data=request.data)
        ser.is_valid(raise_exception=True)
        ser.save()
        payload = _settings_payload(s)
        record(request.user, "llm.settings", {k: v for k, v in payload.items() if k != "openai_key_hint"})
        return Response(payload)


class PullView(APIView):
    permission_classes = [IsInstructor]

    def post(self, request):
        ser = PullSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        name = ser.validated_data["name"]
        record(request.user, "llm.pull", {"model": name})

        def gen():
            yield from providers.pull(name)
            yield {"done": True}

        return sse_response(gen)


class TestView(APIView):
    permission_classes = [IsInstructor]

    def post(self, request):
        ser = TestSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        start = time.monotonic()
        try:
            reply = providers.chat(ser.validated_data["model"], [
                {"role": "system", "content": "Answer in one short sentence."},
                {"role": "user", "content": "Say hello to a cybersecurity learner in Ghana."},
            ])
        except providers.LLMError as exc:
            return Response({"ok": False, "latency_ms": None, "reply": str(exc)})
        return Response({"ok": True, "latency_ms": int((time.monotonic() - start) * 1000), "reply": reply.strip()})
