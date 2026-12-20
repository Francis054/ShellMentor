from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError("Email is required")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True, role=User.Role.INSTRUCTOR)
        extra.setdefault("accepted_terms_at", timezone.now())
        return self._create(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    """Email-login user. Learners learn; instructors also manage models and see the class."""

    class Role(models.TextChoices):
        LEARNER = "learner", "Learner"
        INSTRUCTOR = "instructor", "Instructor"

    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150, blank=True)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.LEARNER)
    level = models.CharField(
        max_length=16,
        choices=[("beginner", "Beginner"), ("intermediate", "Intermediate"), ("advanced", "Advanced")],
        default="beginner",
    )
    accepted_terms_at = models.DateTimeField(null=True, blank=True)

    # The learner's own AI: an Ollama or LM Studio server on *their* computer. The
    # browser talks to it directly; the backend never fetches this URL.
    ai_provider = models.CharField(max_length=16, blank=True, default="",
                                   choices=[("ollama", "Ollama"), ("lmstudio", "LM Studio")])
    ai_base_url = models.CharField(max_length=300, blank=True, default="")
    ai_model = models.CharField(max_length=200, blank=True, default="")
    # The learner's own account at an AI service (llm/byok.py). The key is
    # encrypted; only its last four characters are ever shown.
    api_provider = models.CharField(max_length=16, blank=True, default="")
    api_base_url = models.CharField(max_length=300, blank=True, default="")  # custom provider only
    api_model = models.CharField(max_length=200, blank=True, default="")
    api_key_enc = models.TextField(blank=True, default="")
    api_key_hint = models.CharField(max_length=8, blank=True, default="")
    api_added_at = models.DateTimeField(null=True, blank=True)
    setup_completed_at = models.DateTimeField(null=True, blank=True)
    placement_score = models.PositiveSmallIntegerField(null=True, blank=True)
    placement_max = models.PositiveSmallIntegerField(null=True, blank=True)
    mentor_plan_md = models.TextField(blank=True, default="")
    mentor_plan_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: list[str] = []

    @property
    def has_own_ai(self) -> bool:
        return bool(self.ai_provider and self.ai_base_url and self.ai_model)

    @property
    def has_api_key(self) -> bool:
        return bool(self.api_provider and self.api_model and self.api_key_enc)

    @property
    def needs_setup(self) -> bool:
        """Learners connect their own model and set their level before using the app."""
        return self.setup_completed_at is None and not self.is_instructor

    @property
    def is_instructor(self) -> bool:
        return self.role == self.Role.INSTRUCTOR or self.is_superuser

    def __str__(self) -> str:
        return self.email
