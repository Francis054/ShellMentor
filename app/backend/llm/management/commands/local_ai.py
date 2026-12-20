"""Point ShellMentor at the AI on this computer. Run by the local-edition installer:

    python manage.py local_ai --ollama --model qwen2.5:3b
    python manage.py local_ai --lmstudio --model qwen2.5-3b-instruct
    python manage.py local_ai --freellmapi            # free cloud AI; key pasted later in /install
"""
import os

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from llm import providers
from llm.models import LLMSettings


class Command(BaseCommand):
    help = "Use this computer's Ollama or LM Studio as ShellMentor's AI."

    def add_arguments(self, parser):
        src = parser.add_mutually_exclusive_group(required=True)
        src.add_argument("--ollama", action="store_true")
        src.add_argument("--lmstudio", action="store_true")
        src.add_argument("--freellmapi", action="store_true", help="FreeLLMAPI (the freellmapi service)")
        parser.add_argument("--model", default="", help="Model to answer every task (empty: keep the current one)")

    def handle(self, *args, ollama, lmstudio, freellmapi, model, **kw):
        s = LLMSettings.load()
        if freellmapi:
            if not settings.FREELLMAPI_URL:
                raise CommandError("FREELLMAPI_URL is not set: turn it on with `shellmentor ai freellmapi`.")
            s.openai_base_url = settings.FREELLMAPI_URL
            model = model or "auto"
            model = f"openai:{model}" if not model.startswith("openai:") else model
            # The unified key can come from the environment (never a command-line argument).
            key = os.environ.get("FREELLMAPI_KEY", "").strip()
            if key:
                s.set_openai_api_key(key)
        elif ollama:
            s.ollama_url = settings.HOST_OLLAMA_URL
        else:
            s.openai_base_url = settings.HOST_LMSTUDIO_URL
            model = f"openai:{model}" if model and not model.startswith("openai:") else model
        if model:
            s.default_model = model
        s.save()
        reachable, models, error = providers.list_models()
        names = {m["name"] for m in models}
        self.stdout.write(f"AI on this computer: {'reachable' if reachable else 'NOT reachable'}; {len(names)} models.")
        if freellmapi and not s.openai_api_key_enc:
            self.stdout.write("FreeLLMAPI chosen. Add your free keys at "
                              f"{settings.FREELLMAPI_DASHBOARD_URL}, then paste its unified key at /install.")
            return
        if not reachable:
            raise CommandError(error or "The AI on this computer did not answer.")
        if model and model not in names:
            self.stdout.write(self.style.WARNING(f"{model} is not downloaded yet; the setup page can download it."))
