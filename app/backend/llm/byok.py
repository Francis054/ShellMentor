"""Bring your own API key: a learner's own account at an AI service drives their
coach, tutor, skills check and plan.

* The key is encrypted at rest (Fernet; key from API_KEY_ENCRYPTION_KEY, or derived
  from SECRET_KEY) and never returned, logged or put in a URL.
* Calls are made by the server (the key never reaches the page), only to the
  preset providers below or to a custom https address that resolves to public
  IP addresses (no internal services: SSRF guard on save and on every call).
* Provider error bodies are not passed on (they can echo part of the key); the
  learner gets a plain message per HTTP status.
"""
from __future__ import annotations

import base64
import hashlib
import ipaddress
import json
import socket
from collections.abc import Iterator
from urllib.parse import urlsplit

import httpx
from cryptography.fernet import Fernet, InvalidToken
from decouple import config
from django.conf import settings

from .providers import LLMError

ANTHROPIC_VERSION = "2023-06-01"

# kind: the wire format. "openai" = POST {base}/chat/completions, GET {base}/models.
PROVIDERS: dict[str, dict] = {
    "openai": {"label": "OpenAI", "base": "https://api.openai.com/v1", "kind": "openai",
               "keys_url": "https://platform.openai.com/api-keys"},
    "anthropic": {"label": "Anthropic Claude", "base": "https://api.anthropic.com/v1", "kind": "anthropic",
                  "keys_url": "https://console.anthropic.com/settings/keys"},
    "gemini": {"label": "Google Gemini", "base": "https://generativelanguage.googleapis.com/v1beta/openai",
               "kind": "openai", "keys_url": "https://aistudio.google.com/apikey"},
    "groq": {"label": "Groq", "base": "https://api.groq.com/openai/v1", "kind": "openai",
             "keys_url": "https://console.groq.com/keys"},
    "openrouter": {"label": "OpenRouter", "base": "https://openrouter.ai/api/v1", "kind": "openai",
                   "keys_url": "https://openrouter.ai/keys"},
    "mistral": {"label": "Mistral", "base": "https://api.mistral.ai/v1", "kind": "openai",
                "keys_url": "https://console.mistral.ai/api-keys"},
    "custom": {"label": "Other (OpenAI-compatible)", "base": "", "kind": "openai", "keys_url": ""},
}


class ApiKeyError(LLMError):
    """A problem with the learner's key or provider, safe to show them."""


# ---------------------------------------------------------------- encryption
def _fernet() -> Fernet:
    raw = config("API_KEY_ENCRYPTION_KEY", default="")
    if raw:
        return Fernet(raw.encode())
    digest = hashlib.sha256(b"shellmentor-api-keys:" + settings.SECRET_KEY.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt(secret: str) -> str:
    return _fernet().encrypt(secret.encode()).decode()


def decrypt(token: str) -> str:
    try:
        return _fernet().decrypt(token.encode()).decode()
    except (InvalidToken, ValueError) as exc:
        raise ApiKeyError("Your saved API key can no longer be read (the server's secret changed). "
                        "Please add it again under My AI mentor.") from exc


def hint(secret: str) -> str:
    """What we show about a key: its last four characters."""
    return f"…{secret[-4:]}" if len(secret) >= 8 else "…"


# ---------------------------------------------------------------- addresses
def _public_host(host: str) -> bool:
    try:
        infos = socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)
    except socket.gaierror:
        return False
    ips = {ipaddress.ip_address(i[4][0]) for i in infos}
    return bool(ips) and all(ip.is_global for ip in ips)


def check_custom_url(url: str) -> str:
    """A custom base URL: https, no credentials/query/fragment, public addresses only."""
    u = urlsplit((url or "").strip())
    if u.scheme != "https" or not u.hostname or u.username or u.password or u.query or u.fragment:
        raise ApiKeyError("Use an https:// address without a user name, query or fragment.")
    if not _public_host(u.hostname):
        raise ApiKeyError("That address is not a public internet address, so ShellMentor will not call it.")
    return url.strip().rstrip("/")


def base_url(provider: str, custom: str = "") -> str:
    p = PROVIDERS.get(provider)
    if p is None:
        raise ApiKeyError("Unknown AI service.")
    return check_custom_url(custom) if provider == "custom" else p["base"]


# ---------------------------------------------------------------- HTTP
def _headers(provider: str, key: str) -> dict:
    if PROVIDERS[provider]["kind"] == "anthropic":
        return {"x-api-key": key, "anthropic-version": ANTHROPIC_VERSION}
    h = {"Authorization": f"Bearer {key}"}
    if provider == "openrouter":
        h |= {"X-Title": "ShellMentor"}
    return h


def _status_error(provider: str, status: int) -> ApiKeyError:
    label = PROVIDERS[provider]["label"]
    return ApiKeyError({
        400: f"{label} refused the request. The model name may be wrong for this service.",
        401: f"{label} did not accept the API key. Check it was copied in full.",
        402: f"{label} says the account needs credit or a payment method.",
        403: f"{label} says this key may not use that model or service.",
        404: f"{label} does not know that model. Pick one from the list.",
        429: f"{label} is limiting requests (rate limit or used-up quota). Wait a minute or check your plan.",
    }.get(status, f"{label} answered with an error ({status}). Try again in a moment."))


def _timeout() -> httpx.Timeout:
    return httpx.Timeout(15.0, read=settings.LLM_TIMEOUT_S)


def list_models(provider: str, key: str, custom: str = "") -> list[str]:
    base = base_url(provider, custom)
    try:
        r = httpx.get(f"{base}/models", headers=_headers(provider, key), timeout=httpx.Timeout(15.0),
                      follow_redirects=False)
    except httpx.HTTPError as exc:
        raise ApiKeyError(f"Could not reach {PROVIDERS[provider]['label']} ({exc.__class__.__name__}).") from exc
    if r.status_code >= 400:
        raise _status_error(provider, r.status_code)
    try:
        data = r.json().get("data") or []
    except ValueError as exc:
        raise ApiKeyError("The service answered, but not with a model list.") from exc
    names = [str(m.get("id", "")).removeprefix("models/") for m in data if m.get("id")]
    skip = ("embed", "whisper", "tts", "dall-e", "image", "moderation", "audio", "transcribe", "rerank")
    return sorted({n for n in names if not any(s in n.lower() for s in skip)})[:300]


def stream(provider: str, key: str, model: str, messages: list[dict], custom: str = "",
           temperature: float = 0.4, max_tokens: int | None = None) -> Iterator[str]:
    """Yields text deltas from the learner's service."""
    base = base_url(provider, custom)
    if PROVIDERS[provider]["kind"] == "anthropic":
        system = "\n\n".join(m["content"] for m in messages if m["role"] == "system")
        payload = {"model": model, "max_tokens": max_tokens or 1500, "temperature": temperature, "stream": True,
                   "messages": [m for m in messages if m["role"] in ("user", "assistant")]}
        if system:
            payload["system"] = system
        url = f"{base}/messages"
    else:
        payload = {"model": model, "messages": messages, "stream": True, "temperature": temperature}
        if max_tokens:
            payload["max_tokens"] = max_tokens
        url = f"{base}/chat/completions"
    try:
        with httpx.stream("POST", url, json=payload, headers=_headers(provider, key), timeout=_timeout(),
                          follow_redirects=False) as r:
            if r.status_code >= 400:
                r.read()
                raise _status_error(provider, r.status_code)
            for line in r.iter_lines():
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    ev = json.loads(data)
                except ValueError:
                    continue
                if ev.get("type") == "error" or ev.get("error"):
                    raise ApiKeyError(f"{PROVIDERS[provider]['label']} stopped with an error. Try again.")
                if ev.get("type") == "content_block_delta":  # Anthropic
                    if (d := ev.get("delta") or {}).get("type") == "text_delta" and d.get("text"):
                        yield d["text"]
                    continue
                if ev.get("type") == "message_stop":
                    break
                choice = (ev.get("choices") or [{}])[0]
                if delta := (choice.get("delta") or {}).get("content") or "":
                    yield delta
    except httpx.HTTPError as exc:
        raise ApiKeyError(f"{PROVIDERS[provider]['label']} did not answer ({exc.__class__.__name__}).") from exc


# ---------------------------------------------------------------- per user
def user_stream(user, messages: list[dict], temperature: float = 0.4, max_tokens: int | None = None) -> Iterator[str]:
    if not user.has_api_key:
        raise ApiKeyError("No API key is saved.")
    yield from stream(user.api_provider, decrypt(user.api_key_enc), user.api_model, messages,
                      user.api_base_url, temperature, max_tokens)


def user_chat(user, messages: list[dict], temperature: float = 0.2, max_tokens: int | None = None) -> str:
    return "".join(user_stream(user, messages, temperature, max_tokens))


def model_label(user) -> str:
    return f"{user.api_provider}:{user.api_model}"[:200]
