import json
from collections.abc import Iterator

import httpx
from django.conf import settings


class RunnerError(RuntimeError):
    pass


def _headers():
    return {"Authorization": f"Bearer {settings.SANDBOX_RUNNER_TOKEN}"}


def create_lab(lab_id: int, template: str, mission: str = "") -> dict:
    body = {"lab_id": str(lab_id), "template": template}
    if mission:
        body["mission"] = mission
    try:
        r = httpx.post(f"{settings.SANDBOX_RUNNER_URL}/labs", json=body,
                       headers=_headers(), timeout=httpx.Timeout(10, read=900))
    except httpx.HTTPError as exc:
        raise RunnerError(f"Sandbox runner unreachable ({exc.__class__.__name__}).") from exc
    if r.status_code != 200:
        raise RunnerError(r.json().get("rejected") or r.json().get("error") or f"runner error {r.status_code}")
    return r.json()


def destroy_lab(lab_id: int) -> None:
    try:
        httpx.delete(f"{settings.SANDBOX_RUNNER_URL}/labs/{lab_id}", headers=_headers(), timeout=60)
    except httpx.HTTPError as exc:
        raise RunnerError(f"Sandbox runner unreachable ({exc.__class__.__name__}).") from exc


def run(lab_id: int, adapter: str, args: dict) -> Iterator[dict]:
    try:
        with httpx.stream("POST", f"{settings.SANDBOX_RUNNER_URL}/runs", headers=_headers(),
                          json={"lab_id": str(lab_id), "adapter": adapter, "args": args},
                          timeout=httpx.Timeout(10, read=1000)) as r:
            if r.status_code != 200:
                r.read()
                raise RunnerError(r.text[:300])
            for line in r.iter_lines():
                if line:
                    yield json.loads(line)
    except httpx.HTTPError as exc:
        raise RunnerError(f"Sandbox runner unreachable ({exc.__class__.__name__}).") from exc
