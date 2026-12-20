"""First run of the local edition, like Jenkins' "Unlock Jenkins": the installer
prints a one-time unlock code; whoever enters it here creates the first admin
account. Closed for good once any admin exists, and never open on the online site."""
import hmac

from django.conf import settings
from django.contrib.auth import login, password_validation
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.models import User
from audit.models import record

from .serializers import UserSerializer


def needs_install() -> bool:
    return bool(settings.LOCAL_EDITION and settings.SETUP_UNLOCK_CODE) and not User.objects.filter(
        is_superuser=True).exists() and not User.objects.filter(role=User.Role.INSTRUCTOR).exists()


class InstallSerializer(serializers.Serializer):
    unlock_code = serializers.CharField(max_length=200, trim_whitespace=True)
    email = serializers.EmailField(required=False)
    full_name = serializers.CharField(max_length=150, required=False)
    password = serializers.CharField(write_only=True, trim_whitespace=False, required=False)
    level = serializers.ChoiceField(choices=["beginner", "intermediate", "advanced"], default="beginner")

    def validate_unlock_code(self, value):
        if not hmac.compare_digest(value.replace(" ", "").encode(), settings.SETUP_UNLOCK_CODE.encode()):
            raise serializers.ValidationError("That is not the unlock code. Run `shellmentor unlock-code` to see it again.")
        return value

    def validate(self, attrs):
        if attrs.get("password") is not None:  # second step: create the account
            for f in ("email", "full_name"):
                if not attrs.get(f):
                    raise serializers.ValidationError({f: "This field is required."})
            attrs["email"] = attrs["email"].lower()
            if User.objects.filter(email=attrs["email"]).exists():
                raise serializers.ValidationError({"email": "An account with this email already exists."})
            password_validation.validate_password(attrs["password"], User(email=attrs["email"], full_name=attrs["full_name"]))
        return attrs


class InstallView(APIView):
    """GET → {local_edition, needs_install, recommended_model}. POST {unlock_code} checks
    the code; POST {unlock_code, email, full_name, password, level} creates the admin and signs in."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def get_throttles(self):
        return [] if self.request.method == "GET" else super().get_throttles()

    def get(self, request):
        open_ = needs_install()
        return Response({"local_edition": settings.LOCAL_EDITION, "needs_install": open_,
                         "recommended_model": settings.LOCAL_RECOMMENDED_MODEL if open_ else ""})

    def post(self, request):
        if not needs_install():
            return Response({"detail": "ShellMentor is already set up. Sign in instead."}, status=status.HTTP_404_NOT_FOUND)
        ser = InstallSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        v = ser.validated_data
        if v.get("password") is None:
            return Response({"unlocked": True})
        user = User.objects.create_superuser(email=v["email"], password=v["password"], full_name=v["full_name"])
        user.level = v["level"]
        user.save(update_fields=["level"])
        login(request, user)
        record(user, "install.admin_created", {"local_edition": True})
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)
