"""Point ShellMentor at the AI on this computer. Run by the local-edition installer:

    python manage.py local_ai --ollama --model qwen2.5:3b
    python manage.py local_ai --lmstudio --model qwen2.5-3b-instruct
"""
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
        parser.add_argument("--model", default="", help="Model to answer every task (empty: keep the current one)")

    def handle(self, *args, ollama, lmstudio, model, **kw):
        s = LLMSettings.load()
        if ollama:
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
        if not reachable:
            raise CommandError(error or "The AI on this computer did not answer.")
        if model and model not in names:
            self.stdout.write(self.style.WARNING(f"{model} is not downloaded yet; the setup page can download it."))
