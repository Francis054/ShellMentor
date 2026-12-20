import re
from urllib.parse import urlsplit

from rest_framework import serializers

from llm.models import TASKS, LLMSettings

MODEL_NAME = re.compile(r"^[A-Za-z0-9._:/\-]{1,200}$")


def _check_name(value: str) -> str:
    if value and not MODEL_NAME.match(value):
        raise serializers.ValidationError("Model names may contain letters, digits, '.', '_', ':', '/', '-'.")
    return value


def _server_url(value: str, *, allow_path: bool, example: str) -> str:
    """A model-server URL: http(s), a host, optional port and (if allowed) a path.
    Never credentials, a query or a fragment."""
    value = (value or "").strip().rstrip("/")
    if not value:
        return ""
    if len(value) > 300:
        raise serializers.ValidationError("URL is too long.")
    try:
        parts = urlsplit(value)
        parts.port  # noqa: B018 — raises on a bad port
    except ValueError:
        raise serializers.ValidationError(f"Use a URL like {example}.")
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise serializers.ValidationError(f"Use a URL like {example}.")
    if parts.username or parts.password or parts.query or parts.fragment:
        raise serializers.ValidationError("No credentials, query or fragment in the URL.")
    if not allow_path and parts.path not in ("", "/"):
        raise serializers.ValidationError("Give only the scheme, host and port — no path.")
    return value


class SettingsSerializer(serializers.ModelSerializer):
    # Write-only: the OpenAI-compatible server's key (e.g. FreeLLMAPI's unified key).
    # Omitted or blank keeps the saved key; clear_openai_api_key removes it.
    openai_api_key = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=500,
                                           trim_whitespace=True)
    clear_openai_api_key = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = LLMSettings
        fields = ["default_model", "task_models", "openai_base_url", "ollama_url",
                  "openai_api_key", "clear_openai_api_key"]

    def validate_openai_api_key(self, value):
        if value and (any(c.isspace() for c in value) or not value.isprintable()):
            raise serializers.ValidationError("That does not look like an API key.")
        return value

    def update(self, instance, validated_data):
        key = validated_data.pop("openai_api_key", "")
        if validated_data.pop("clear_openai_api_key", False):
            instance.set_openai_api_key("")
        if key:
            instance.set_openai_api_key(key)
        return super().update(instance, validated_data)

    def validate_ollama_url(self, value):
        return _server_url(value, allow_path=False, example="http://host.docker.internal:11435")

    def validate_openai_base_url(self, value):
        return _server_url(value, allow_path=True, example="http://host.docker.internal:11436/v1")

    def validate_default_model(self, value):
        return _check_name(value)

    def validate_task_models(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Expected an object.")
        clean = {}
        for task in TASKS:
            v = value.get(task, "") or ""
            if not isinstance(v, str):
                raise serializers.ValidationError(f"{task}: expected a string.")
            clean[task] = _check_name(v)
        return clean


class PullSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)

    def validate_name(self, value):
        if not MODEL_NAME.match(value) or value.startswith("openai:"):
            raise serializers.ValidationError("Not a valid Ollama model name (e.g. qwen2.5:7b).")
        return value


class TestSerializer(serializers.Serializer):
    model = serializers.CharField(max_length=200)

    def validate_model(self, value):
        return _check_name(value)
