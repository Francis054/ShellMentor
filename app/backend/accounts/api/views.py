from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils.decorators import method_decorator
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle, UserRateThrottle
from rest_framework.views import APIView

from django.utils import timezone

from audit.models import record

from llm import byok

from .serializers import AiConfigSerializer, ApiKeySerializer, PlanSerializer, SetupCompleteSerializer, LoginSerializer, SignupSerializer, UserSerializer


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        get_token(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SignupView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ser = SignupSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = ser.save()
        login(request, user)
        record(user, "account.signup", {"accepted_terms": True})
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        user = authenticate(request, email=ser.validated_data["email"].lower(), password=ser.validated_data["password"])
        if user is None:
            return Response({"detail": "Email or password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        login(request, user)
        record(user, "account.login", {})
        return Response(UserSerializer(user).data)


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        ser = UserSerializer(request.user, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(ser.data)


class AiConfigView(APIView):
    """PUT the learner's own Ollama / LM Studio server and model; DELETE to stop
    using it (the tutor falls back to the server's model, if any)."""

    permission_classes = [IsAuthenticated]

    def put(self, request):
        ser = AiConfigSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        u = request.user
        u.ai_provider = ser.validated_data["provider"]
        u.ai_base_url = ser.validated_data["base_url"]
        u.ai_model = ser.validated_data["model"]
        u.save(update_fields=["ai_provider", "ai_base_url", "ai_model"])
        return Response(UserSerializer(u).data)

    def delete(self, request):
        u = request.user
        u.ai_provider = u.ai_base_url = u.ai_model = ""
        u.save(update_fields=["ai_provider", "ai_base_url", "ai_model"])
        return Response(UserSerializer(u).data)


class ApiKeyThrottle(UserRateThrottle):
    scope = "api_key"  # its own counter: checking keys calls the provider
    rate = "30/hour"


def _key_for(request, data) -> str:
    """The key in the request, or the saved one when the learner keeps the same service."""
    u = request.user
    if data.get("api_key"):
        return data["api_key"]
    if u.has_api_key and u.api_provider == data["provider"] and u.api_base_url == data["base_url"]:
        return byok.decrypt(u.api_key_enc)
    raise byok.ApiKeyError("Paste your API key.")


class ApiKeyView(APIView):
    """The learner's own AI service and API key. PUT saves (the key is encrypted
    and never returned), DELETE forgets it. Calls go server → provider only."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ApiKeyThrottle]

    def put(self, request):
        ser = ApiKeySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        if not d["model"]:
            return Response({"model": ["Choose a model."]}, status=400)
        try:
            key = _key_for(request, d)
        except byok.ApiKeyError as exc:
            return Response({"api_key": [str(exc)]}, status=400)
        u = request.user
        u.api_provider, u.api_base_url, u.api_model = d["provider"], d["base_url"], d["model"]
        u.api_key_enc, u.api_key_hint, u.api_added_at = byok.encrypt(key), byok.hint(key), timezone.now()
        u.save(update_fields=["api_provider", "api_base_url", "api_model", "api_key_enc", "api_key_hint", "api_added_at"])
        record(u, "ai.api_key.saved", {"provider": d["provider"], "model": d["model"]})
        return Response(UserSerializer(u).data)

    def delete(self, request):
        u = request.user
        u.api_provider = u.api_base_url = u.api_model = u.api_key_enc = u.api_key_hint = ""
        u.api_added_at = None
        u.save(update_fields=["api_provider", "api_base_url", "api_model", "api_key_enc", "api_key_hint", "api_added_at"])
        record(u, "ai.api_key.removed", {})
        return Response(UserSerializer(u).data)


class ApiKeyModelsView(APIView):
    """POST {provider, base_url?, api_key?} → the models that key can use. Checks
    the key without saving it (or uses the saved key when none is sent)."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ApiKeyThrottle]

    def post(self, request):
        ser = ApiKeySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        try:
            models = byok.list_models(d["provider"], _key_for(request, d), d["base_url"])
        except byok.ApiKeyError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response({"models": models})


class ApiKeyTestView(APIView):
    """POST → one short reply from the saved key and model, with the time it took."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ApiKeyThrottle]

    def post(self, request):
        import time

        u = request.user
        if not u.has_api_key:
            return Response({"detail": "Save an API key first."}, status=400)
        t0 = time.monotonic()
        try:
            text = byok.user_chat(u, [{"role": "system", "content": "Answer in one short, friendly sentence."},
                                      {"role": "user", "content": "Greet a new cybersecurity learner in Ghana."}],
                                  max_tokens=80)
        except byok.ApiKeyError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response({"text": text.strip()[:500], "ms": int((time.monotonic() - t0) * 1000)})


class SetupCompleteView(APIView):
    """Last step of first-run setup: the confirmed level, and the plan the
    learner's own AI (or the built-in Guide) wrote. Learners without their own
    AI are taught by the built-in Guide, so no AI is required here."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        u = request.user
        ser = SetupCompleteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        u.level = ser.validated_data["level"]
        fields = ["level", "setup_completed_at"]
        if plan := ser.validated_data.get("mentor_plan_md"):
            u.mentor_plan_md, u.mentor_plan_at = plan, timezone.now()
            fields += ["mentor_plan_md", "mentor_plan_at"]
        u.setup_completed_at = timezone.now()
        u.save(update_fields=fields)
        return Response(UserSerializer(u).data)


class PlanView(APIView):
    """Save a freshly written mentor plan (written by the learner's own AI)."""

    permission_classes = [IsAuthenticated]

    def put(self, request):
        ser = PlanSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        u = request.user
        u.mentor_plan_md, u.mentor_plan_at = ser.validated_data["mentor_plan_md"], timezone.now()
        u.save(update_fields=["mentor_plan_md", "mentor_plan_at"])
        return Response(UserSerializer(u).data)
