import re
from urllib.parse import urlsplit

from django.contrib.auth import password_validation
from django.utils import timezone
from rest_framework import serializers

from accounts.models import User


LEVELS = ["beginner", "intermediate", "advanced"]
MODEL_NAME = re.compile(r"^[A-Za-z0-9._:/@\-]{1,200}$")


class UserSerializer(serializers.ModelSerializer):
    is_instructor = serializers.BooleanField(read_only=True)
    needs_setup = serializers.BooleanField(read_only=True)
    ai = serializers.SerializerMethodField()
    assistant = serializers.SerializerMethodField()
    api = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "level", "is_instructor", "date_joined",
                  "needs_setup", "ai", "assistant", "api", "placement_score", "placement_max", "mentor_plan_md",
                  "mentor_plan_at"]
        read_only_fields = ["id", "email", "role", "is_instructor", "date_joined", "needs_setup", "ai", "assistant", "api",
                            "placement_score", "placement_max", "mentor_plan_md", "mentor_plan_at"]

    def get_assistant(self, user) -> str:
        """What answers this learner: 'own' (their model), 'server' or 'guide' (built in, no model)."""
        from guide.engine import assistant_for  # avoid an import cycle at start-up

        return assistant_for(user)

    def get_api(self, user):
        """The learner's own API key: which service and model, never the key (only its last 4 characters)."""
        if not user.has_api_key:
            return None
        from llm.byok import PROVIDERS

        return {"provider": user.api_provider, "label": PROVIDERS.get(user.api_provider, {}).get("label", user.api_provider),
                "base_url": user.api_base_url, "model": user.api_model, "key_hint": user.api_key_hint,
                "added_at": user.api_added_at}

    def get_ai(self, user):
        if not user.has_own_ai:
            return None
        return {"provider": user.ai_provider, "base_url": user.ai_base_url, "model": user.ai_model}


class AiConfigSerializer(serializers.Serializer):
    """The learner's own model server. Used only by their browser, so any http(s)
    URL is allowed, but never credentials, a query or a fragment."""

    provider = serializers.ChoiceField(choices=["ollama", "lmstudio"])
    base_url = serializers.CharField(max_length=300)
    model = serializers.CharField(max_length=200)

    def validate_base_url(self, value):
        value = value.strip().rstrip("/")
        try:
            parts = urlsplit(value)
            parts.port  # noqa: B018 — raises on a bad port
        except ValueError:
            raise serializers.ValidationError("Use a URL like http://localhost:11434.")
        if parts.scheme not in ("http", "https") or not parts.hostname:
            raise serializers.ValidationError("Use a URL like http://localhost:11434.")
        if parts.username or parts.password or parts.query or parts.fragment:
            raise serializers.ValidationError("No credentials, query or fragment in the URL.")
        return value

    def validate_model(self, value):
        if not MODEL_NAME.match(value):
            raise serializers.ValidationError("Not a valid model name.")
        return value


class ApiKeySerializer(serializers.Serializer):
    """A learner's own AI service. `api_key` may be left out to keep the saved key
    (to change only the model). The key is write-only and never echoed."""

    provider = serializers.ChoiceField(choices=["openai", "anthropic", "gemini", "groq", "openrouter", "mistral", "custom"])
    base_url = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    model = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    api_key = serializers.CharField(max_length=500, required=False, allow_blank=True, default="", write_only=True,
                                    trim_whitespace=True)

    def validate_api_key(self, value):
        if value and (len(value) < 8 or any(c.isspace() for c in value)):
            raise serializers.ValidationError("That does not look like an API key. Copy it again, in full.")
        return value

    def validate_model(self, value):
        if value and not MODEL_NAME.match(value):
            raise serializers.ValidationError("Not a valid model name.")
        return value

    def validate(self, data):
        from llm import byok

        try:
            data["base_url"] = byok.base_url(data["provider"], data.get("base_url", ""))
        except byok.ApiKeyError as exc:
            raise serializers.ValidationError({"base_url": str(exc)})
        if data["provider"] != "custom":
            data["base_url"] = ""
        return data


class SetupCompleteSerializer(serializers.Serializer):
    level = serializers.ChoiceField(choices=LEVELS)
    mentor_plan_md = serializers.CharField(max_length=20000, required=False, allow_blank=True)


class PlanSerializer(serializers.Serializer):
    mentor_plan_md = serializers.CharField(max_length=20000, allow_blank=True)


class SignupSerializer(serializers.Serializer):
    email = serializers.EmailField()
    full_name = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    level = serializers.ChoiceField(choices=["beginner", "intermediate", "advanced"], default="beginner")
    accepted_terms = serializers.BooleanField()

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_accepted_terms(self, value):
        if value is not True:
            raise serializers.ValidationError("You must agree to use these skills only on systems you are authorised to test.")
        return value

    def validate(self, attrs):
        password_validation.validate_password(attrs["password"], User(email=attrs["email"], full_name=attrs["full_name"]))
        return attrs

    def create(self, validated):
        return User.objects.create_user(
            email=validated["email"],
            password=validated["password"],
            full_name=validated["full_name"],
            level=validated["level"],
            accepted_terms_at=timezone.now(),
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
