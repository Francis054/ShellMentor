#!/usr/bin/env bash
# Builds the ussd-gateway repository: Oyoko Telecom's in-house service tokens leak in
# several places (plain text, git history only, base64 in a Kubernetes Secret, and
# inside an untracked release zip). Default gitleaks rules do not know this token format.
# Deterministic: fixed authors/dates (stable commit hashes), fixed zip timestamps.
set -euo pipefail
umask 022
R=ussd-gateway
rm -rf "$R"; mkdir -p "$R"; cd "$R"
export GIT_CONFIG_NOSYSTEM=1 HOME=/nonexistent-dhgh
g() { git -c user.useConfigOnly=false -c init.defaultBranch=main -c commit.gpgsign=false "$@"; }
commit() { # name email date message
  GIT_AUTHOR_NAME="$1" GIT_AUTHOR_EMAIL="$2" GIT_AUTHOR_DATE="$3" \
  GIT_COMMITTER_NAME="$1" GIT_COMMITTER_EMAIL="$2" GIT_COMMITTER_DATE="$3" \
  g commit -q -m "$4"
}
# Fictional tokens, assembled from a prefix and a hash so no token appears literally.
tok() { printf '%s%s' "oyk""_svc_" "$(printf '%s' "$1" | sha256sum | cut -c1-24)"; }
T_ENV=$(tok "oyoko-dev-laptop-yaw")      # .env + smoke test, later deleted
T_OLD=$(tok "oyoko-prod-sms-2026-07")    # first prod value, rotated
T_NEW=$(tok "oyoko-prod-sms-2026-08")    # rotated value, still in plain text
T_K8S=$(tok "oyoko-k8s-sms-secret")      # base64 inside a Kubernetes Secret
T_ZIP=$(tok "oyoko-release-1.4.0")       # only inside the untracked release zip

g init -q .
cat > README.md <<'MD'
# ussd-gateway

USSD menu gateway for **Oyoko Telecom** (fictional). Customers dial `*919#` to buy
data bundles, check balances and send airtime. The gateway calls the internal SMS
and billing services with an Oyoko **service token** (see SECURITY.md).

    pip install -r requirements.txt
    OYOKO_SVC=... python3 -m app.gateway
MD
cat > SECURITY.md <<'MD'
# Security notes

## Oyoko service tokens

Internal services authenticate with service tokens. Format:

- the prefix `oyk_svc_`
- followed by exactly 24 characters, each a lowercase letter (a-z) or a digit (0-9)

Tokens are issued by the platform team and must only ever be read from the
environment (`OYOKO_SVC`) or from a Kubernetes Secret mounted at run time.
Write `oyk_svc_<redacted>` in documentation, never a real token.

Our CI runs gitleaks with the default rules only. They do not know this token format,
so a dedicated rule (id `oyoko-service-token`) is on the platform team's backlog.
MD
mkdir -p app tests
cat > app/__init__.py <<'PY'
PY
cat > app/gateway.py <<'PY'
import os

SMS_API = "https://sms.internal.oyoko.example/v1/send"


def service_token():
    token = os.environ.get("OYOKO_SVC", "")
    if not token.startswith("oyk_svc_"):
        raise RuntimeError("OYOKO_SVC is missing or malformed")
    return token


def menu(msisdn):
    return ["1. Buy data", "2. Check balance", "3. Send airtime"]
PY
cat > tests/test_tokens.py <<'PY'
import os
import pytest
from app.gateway import service_token


def test_rejects_bad_token(monkeypatch):
    monkeypatch.setenv("OYOKO_SVC", "not-a-token")
    with pytest.raises(RuntimeError):
        service_token()


def test_accepts_placeholder(monkeypatch):
    monkeypatch.setenv("OYOKO_SVC", "oyk_svc_<redacted>")
    assert service_token().startswith("oyk_svc_")
PY
printf 'pytest==8.3.3\n' > requirements.txt
printf '__pycache__/\n*.pyc\n' > .gitignore
g add -A
commit "Ama Owusu" "ama.owusu@oyoko.example" "2026-06-02T09:00:00+00:00" "Initial USSD gateway skeleton"

printf '# local development settings\nSMS_API=https://sms.internal.oyoko.example/v1/send\nOYOKO_SVC=%s\n' "$T_ENV" > .env
g add -A
commit "Yaw Asante" "yaw.asante@oyoko.example" "2026-06-10T14:22:31+00:00" "Add local env for SMS service"

mkdir -p scripts
cat > scripts/smoke_test.sh <<SH
#!/bin/sh
# Quick check that the SMS service accepts our token
curl -s -X POST https://sms.internal.oyoko.example/v1/send \\
  -H "X-Oyoko-Service: ${T_ENV}" \\
  -d '{"to": "+233200000000", "text": "smoke test"}'
SH
g add -A
commit "Yaw Asante" "yaw.asante@oyoko.example" "2026-06-12T10:05:12+00:00" "Add SMS smoke test"

g rm -q --cached .env; rm -f .env
printf '__pycache__/\n*.pyc\n.env\n' > .gitignore
g add -A
commit "Ama Owusu" "ama.owusu@oyoko.example" "2026-06-20T08:41:00+00:00" "Stop tracking .env"

mkdir -p deploy
write_values() {
cat > deploy/values-prod.yaml <<YML
replicaCount: 3
image:
  repository: registry.oyoko.example/ussd-gateway
  tag: "1.3.2"
ussd:
  shortCode: "*919#"
sms:
  endpoint: https://sms.internal.oyoko.example/v1/send
  svc: $1
YML
}
write_values "$T_OLD"
g add -A
commit "Kwabena Mensah" "kwabena.mensah@oyoko.example" "2026-07-01T16:30:45+00:00" "Add Helm values for production"

mkdir -p k8s
B64=$(printf '%s' "$T_K8S" | base64 | tr -d '\n')
cat > k8s/secret-sms.yaml <<YML
apiVersion: v1
kind: Secret
metadata:
  name: ussd-sms-token
  namespace: ussd
type: Opaque
data:
  OYOKO_SVC: ${B64}
YML
g add -A
commit "Efua Boateng" "efua.boateng@oyoko.example" "2026-07-15T11:12:13+00:00" "Move SMS token into a Kubernetes Secret"

write_values "$T_NEW"
g add -A
commit "Kwabena Mensah" "kwabena.mensah@oyoko.example" "2026-08-02T07:55:20+00:00" "Rotate production SMS token"

cat > scripts/smoke_test.sh <<'SH'
#!/bin/sh
# Quick check that the SMS service accepts our token
curl -s -X POST https://sms.internal.oyoko.example/v1/send \
  -H "X-Oyoko-Service: ${OYOKO_SVC:?set OYOKO_SVC}" \
  -d '{"to": "+233200000000", "text": "smoke test"}'
SH
printf '__pycache__/\n*.pyc\n.env\ndist/\n' > .gitignore
g add -A
commit "Yaw Asante" "yaw.asante@oyoko.example" "2026-08-04T13:00:00+00:00" "Read smoke test token from environment"
g gc -q --prune=now 2>/dev/null || true

# Untracked build output (dist/ is in .gitignore): a release bundle with a token inside.
mkdir -p dist
T_ZIP="$T_ZIP" python3 - <<'PY'
import os, zipfile
tok = os.environ["T_ZIP"]
files = {
    "ussd-gateway-1.4.0/README.md": "Release 1.4.0 of the Oyoko USSD gateway.\n",
    "ussd-gateway-1.4.0/app/gateway.py": open("app/gateway.py").read(),
    "ussd-gateway-1.4.0/config/runtime.env":
        "SMS_API=https://sms.internal.oyoko.example/v1/send\nOYOKO_SVC=%s\n" % tok,
}
with zipfile.ZipFile("dist/ussd-gateway-1.4.0.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for name, data in files.items():
        info = zipfile.ZipInfo(name, date_time=(2026, 8, 20, 12, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info, data)
PY
