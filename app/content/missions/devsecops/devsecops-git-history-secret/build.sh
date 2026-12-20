#!/usr/bin/env bash
# Builds a small git repository whose history contains a leaked payment secret key.
# Deterministic: fixed author, committer and dates, so commit hashes never change.
set -euo pipefail
umask 022
R=momo-merchant-api
rm -rf "$R"; mkdir -p "$R"; cd "$R"
export GIT_CONFIG_NOSYSTEM=1 HOME=/nonexistent-dhgh
g() { git -c user.useConfigOnly=false -c init.defaultBranch=main -c commit.gpgsign=false "$@"; }
commit() { # name email date message
  GIT_AUTHOR_NAME="$1" GIT_AUTHOR_EMAIL="$2" GIT_AUTHOR_DATE="$3" \
  GIT_COMMITTER_NAME="$1" GIT_COMMITTER_EMAIL="$2" GIT_COMMITTER_DATE="$3" \
  g commit -q -m "$4"
}
g init -q .

cat > README.md <<'MD'
# momo-merchant-api

Merchant payments API for Tisu Pay (fictional). Lets shops in Accra and Kumasi
accept mobile money and card payments.

Run locally: `python3 app.py`
MD
cat > app.py <<'PY'
from config import settings


def health():
    return {"status": "ok", "service": settings.SERVICE_NAME}


if __name__ == "__main__":
    print(health())
PY
mkdir -p config
cat > config/__init__.py <<'PY'
PY
cat > config/settings.py <<'PY'
SERVICE_NAME = "momo-merchant-api"
CURRENCY = "GHS"
PY
g add -A
commit "Esi Quaye" "esi.quaye@tisupay.example" "2026-08-03T09:12:00+00:00" "Initial commit: merchant API skeleton"

# The leaked key is assembled here so this build script itself does not contain it.
KEY="sk""_live""_""4eC39HqLyjWDarjtT1zdp7dcTISUPAYdhgh"
cat > config/settings.py <<PY
SERVICE_NAME = "momo-merchant-api"
CURRENCY = "GHS"

# Payment gateway (card + mobile money)
PAYMENT_GATEWAY_URL = "https://api.payments-gateway.example/v1"
PAYMENT_SECRET_KEY = "${KEY}"
PY
g add -A
commit "Kojo Badu" "kojo.badu@tisupay.example" "2026-08-05T16:47:21+00:00" "Wire up payment gateway"

cat > app.py <<'PY'
from config import settings


def health():
    return {"status": "ok", "service": settings.SERVICE_NAME, "currency": settings.CURRENCY}


if __name__ == "__main__":
    print(health())
PY
g add -A
commit "Esi Quaye" "esi.quaye@tisupay.example" "2026-08-06T11:03:10+00:00" "Return currency in health check"

cat > config/settings.py <<'PY'
import os

SERVICE_NAME = "momo-merchant-api"
CURRENCY = "GHS"

# Payment gateway (card + mobile money)
PAYMENT_GATEWAY_URL = "https://api.payments-gateway.example/v1"
PAYMENT_SECRET_KEY = os.environ.get("PAYMENT_SECRET_KEY", "")
PY
g add -A
commit "Kojo Badu" "kojo.badu@tisupay.example" "2026-08-09T08:30:55+00:00" "Read payment key from environment"
g gc -q --prune=now 2>/dev/null || true
