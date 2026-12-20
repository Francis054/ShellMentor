from django.db import models

TASKS = ("tutor", "grading", "copilot", "digest")


class LLMSettings(models.Model):
    """Singleton: which model each task uses. Nothing is hard-coded — the
    instructor chooses in Settings. An empty task model falls back to default."""

    default_model = models.CharField(max_length=200, blank=True, default="")
    task_models = models.JSONField(default=dict, blank=True)
    # OpenAI-compatible server (LM Studio, llama.cpp, vLLM), e.g. http://host.docker.internal:11436/v1.
    openai_base_url = models.CharField(max_length=300, blank=True, default="")
    # API key for that server (e.g. FreeLLMAPI's unified key), Fernet-encrypted
    # (llm.byok.encrypt). Never returned by the API: only a hint is shown.
    openai_api_key_enc = models.TextField(blank=True, default="")
    # Which Ollama server to use. Empty = settings.OLLAMA_URL (the bundled container).
    ollama_url = models.CharField(max_length=300, blank=True, default="")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "LLM settings"
        verbose_name_plural = "LLM settings"

    @classmethod
    def load(cls) -> "LLMSettings":
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def ollama_base(self) -> str:
        from django.conf import settings
        return (self.ollama_url or settings.OLLAMA_URL).rstrip("/")

    def openai_api_key(self) -> str:
        if not self.openai_api_key_enc:
            return ""
        from llm.byok import ApiKeyError, decrypt
        try:
            return decrypt(self.openai_api_key_enc)
        except ApiKeyError:
            return ""

    def set_openai_api_key(self, key: str) -> None:
        from llm.byok import encrypt
        self.openai_api_key_enc = encrypt(key) if key else ""

    def model_for(self, task: str) -> str:
        return (self.task_models or {}).get(task) or self.default_model
