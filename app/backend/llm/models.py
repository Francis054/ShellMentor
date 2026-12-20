from django.db import models

TASKS = ("tutor", "grading", "copilot", "digest")


class LLMSettings(models.Model):
    """Singleton: which model each task uses. Nothing is hard-coded — the
    instructor chooses in Settings. An empty task model falls back to default."""

    default_model = models.CharField(max_length=200, blank=True, default="")
    task_models = models.JSONField(default=dict, blank=True)
    # OpenAI-compatible server (LM Studio, llama.cpp, vLLM), e.g. http://host.docker.internal:11436/v1.
    openai_base_url = models.CharField(max_length=300, blank=True, default="")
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

    def model_for(self, task: str) -> str:
        return (self.task_models or {}).get(task) or self.default_model
