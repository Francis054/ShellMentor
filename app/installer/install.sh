#!/usr/bin/env bash
# ShellMentor local edition installer for Linux and macOS.
#
#   curl -fsSL __SHELLMENTOR_URL__/download/install.sh | bash
#
# What it does, asking before anything that changes your computer:
#   1. checks the computer (memory, disk, Docker);
#   2. installs Docker if it is missing (Linux: Docker's own script; macOS: Docker Desktop);
#   3. sets up your AI: uses the Ollama or LM Studio you already have, or installs
#      Ollama, then downloads a model that fits your memory;
#   4. downloads ShellMentor, checks it, builds it and starts it at https://localhost:8443;
#   5. adds the `shellmentor` command (start, stop, status, update, uninstall ...);
#   6. prints a one-time unlock code and opens the setup page, where you create your admin account.
#
# Options:
#   --ai ollama|lmstudio|freellmapi|none
#                               which AI to use (default: the one you have, else ask);
#                               freellmapi = free cloud AI with your own free keys, no model download
#   --model NAME                model to download (default: picked from your memory)
#   --port N                    HTTPS port (default: first free from 8443)
#   --home DIR                  where ShellMentor lives (default: ~/.shellmentor)
#   --bundle FILE|URL           install from this bundle instead of downloading it
#   --trust-cert                add this install's certificate to your browser's trusted list
#   --yes                       answer yes to every question (for scripts)
#   --no-browser                do not open the browser at the end
#   --dry-run                   show what would change on this computer, change nothing
set -euo pipefail
# Braces: bash reads the whole script before running any of it. Under `curl | bash`
# the script is stdin, and a command that reads stdin would otherwise eat the rest of it.
{

SHELLMENTOR_URL="${SHELLMENTOR_URL:-__SHELLMENTOR_URL__}"
SM_HOME="${SHELLMENTOR_HOME:-$HOME/.shellmentor}"
USER="${USER:-$(id -un)}"  # not set in every shell (containers, some sudo/cron shells)
AI="" MODEL="" PORT="" BUNDLE="" YES=0 DRY=0 OPEN=1 TRUST=0 INSECURE=0
PROJECT=shellmentor

while [ $# -gt 0 ]; do
  case "$1" in
    --ai) AI="$2"; shift ;;
    --model) MODEL="$2"; shift ;;
    --port) PORT="$2"; shift ;;
    --home) SM_HOME="$2"; shift ;;
    --bundle) BUNDLE="$2"; shift ;;
    --trust-cert) TRUST=1 ;;
    --yes|-y) YES=1 ;;
    --no-browser) OPEN=0 ;;
    --dry-run) DRY=1 ;;
    --insecure) INSECURE=1 ;;  # testing against a server with a self-signed certificate
    -h|--help) sed -n '2,27p' "$0" 2>/dev/null | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1 (try --help)" >&2; exit 2 ;;
  esac
  shift
done

# ---------------------------------------------------------------- output, in Ghana's colours
if [ -t 1 ]; then R=$'\033[31m' G=$'\033[32m' Y=$'\033[33m' B=$'\033[1m' D=$'\033[2m' N=$'\033[0m'; else R= G= Y= B= D= N=; fi
step() { printf '\n%s==>%s %s%s%s\n' "$G" "$N" "$B" "$*" "$N"; }
ok()   { printf '  %s✓%s %s\n' "$G" "$N" "$*"; }
info() { printf '  %s\n' "$*"; }
warn() { printf '  %s!%s %s\n' "$Y" "$N" "$*"; }
die()  { printf '\n%s✗ %s%s\n' "$R" "$*" "$N" >&2; exit 1; }
# Runs a command that changes this computer; with --dry-run, only shows it.
run()  { if [ "$DRY" = 1 ]; then printf '  %s[dry-run]%s %s\n' "$Y" "$N" "$*"; else "$@"; fi; }
have() { command -v "$1" >/dev/null 2>&1; }

# Questions read the terminal, not stdin (stdin is this script under `curl | bash`).
ask() {  # ask "Question?" default(Y|N) → 0 for yes
  local q="$1" def="${2:-Y}" a=""
  if [ "$YES" = 1 ]; then return 0; fi
  if [ ! -r /dev/tty ]; then [ "$def" = Y ]; return; fi
  printf '  %s?%s %s %s ' "$Y" "$N" "$q" "$([ "$def" = Y ] && echo '[Y/n]' || echo '[y/N]')" >/dev/tty
  read -r a </dev/tty || a=""
  case "${a:-$def}" in [Yy]*) return 0 ;; *) return 1 ;; esac
}
choose() {  # choose "Question" default option1 option2 ... → prints the number picked
  local q="$1" def="$2" i=1 a=""; shift 2
  if [ "$YES" = 1 ] || [ ! -r /dev/tty ]; then echo "$def"; return; fi
  printf '  %s?%s %s\n' "$Y" "$N" "$q" >/dev/tty
  for o in "$@"; do printf '      %s) %s\n' "$i" "$o" >/dev/tty; i=$((i + 1)); done
  printf '    Choose [%s]: ' "$def" >/dev/tty
  read -r a </dev/tty || a=""
  echo "${a:-$def}"
}
fetch() {  # fetch URL FILE
  local k=""; [ "$INSECURE" = 1 ] && k=-k
  curl -fSL $k --retry 3 --progress-bar -o "$2" "$1"
}
rand_hex() { if have openssl; then openssl rand -hex "$1"; else head -c "$1" /dev/urandom | od -An -tx1 | tr -d ' \n'; fi; }
wait_for() {  # wait_for SECONDS what command...
  local t="$1" what="$2" i=0; shift 2
  while ! "$@" >/dev/null 2>&1; do
    i=$((i + 2)); [ "$i" -ge "$t" ] && return 1
    [ $((i % 20)) = 0 ] && info "${D}still waiting for $what…${N}"
    sleep 2
  done
}

cat <<EOF

  ${R}▬▬▬▬▬▬▬▬${Y}▬▬▬▬▬▬▬▬${G}▬▬▬▬▬▬▬▬${N}
  ${B}ShellMentor${N} · local edition
  Hands-on cybersecurity labs with an AI mentor, on your own computer.
  ${R}▬▬▬▬▬▬▬▬${Y}▬▬▬▬▬▬▬▬${G}▬▬▬▬▬▬▬▬${N}
EOF
[ "$DRY" = 1 ] && warn "Dry run: nothing on this computer will change."

# ---------------------------------------------------------------- 1. this computer
step "Checking this computer"
OS="$(uname -s)"
case "$OS" in
  Linux) RAM_KB=$(awk '/MemTotal/ {print $2}' /proc/meminfo) ;;
  Darwin) RAM_KB=$(( $(sysctl -n hw.memsize) / 1024 )) ;;
  *) die "This installer is for Linux and macOS. On Windows, use install.ps1 from the same page." ;;
esac
RAM_GB=$(( RAM_KB / 1048576 ))  # rounded down: a "16 GB" laptop reports 15.x and gets the smaller model
DISK_GB=$(( $(df -Pk "$HOME" | awk 'NR==2 {print $4}') / 1048576 ))
ok "$OS $(uname -m), ${RAM_GB} GB memory, ${DISK_GB} GB free disk"
[ "$RAM_GB" -lt 6 ] && warn "Less than 6 GB memory: labs and the AI will be slow. 8 GB or more is better."
if [ "$DISK_GB" -lt 15 ]; then
  warn "ShellMentor needs about 15 GB of disk (labs, tools and an AI model); you have ${DISK_GB} GB free."
  ask "Continue anyway?" Y || exit 1
fi
have curl || die "curl is needed. Install it first (Linux: sudo apt install curl)."
have tar || die "tar is needed."

# ---------------------------------------------------------------- 2. Docker
step "Docker (runs ShellMentor and its practice labs)"
DOCKER=(docker)
docker_ok() { "${DOCKER[@]}" info >/dev/null 2>&1 && "${DOCKER[@]}" compose version >/dev/null 2>&1; }
if ! have docker; then
  if [ "$OS" = Linux ]; then
    info "Docker is not installed. ShellMentor can install Docker Engine with Docker's official script (needs your sudo password)."
    ask "Install Docker now?" Y || die "Docker is needed. Install it from https://docs.docker.com/engine/install/ and run this again."
    if [ "$DRY" = 1 ]; then run "curl -fsSL https://get.docker.com | sudo sh"; else curl -fsSL https://get.docker.com | sudo sh; fi
    run sudo systemctl enable --now docker
    run sudo usermod -aG docker "$USER"
    DOCKER=(sudo docker)  # the docker group only applies after you sign in again
  else
    info "Docker Desktop is not installed."
    if have brew && ask "Install Docker Desktop with Homebrew?" Y; then
      run brew install --cask docker
      run open -a Docker
    else
      run open "https://www.docker.com/products/docker-desktop/"
      die "Install Docker Desktop, start it once, then run this installer again."
    fi
  fi
fi
if [ "$DRY" = 0 ] && ! docker_ok; then
  if [ "$OS" = Darwin ]; then
    info "Starting Docker Desktop…"; open -a Docker 2>/dev/null || true
    wait_for 240 "Docker Desktop" docker_ok || die "Docker Desktop did not start. Open it once, accept its terms, then run this again."
  elif docker info 2>&1 | grep -qi "permission denied"; then
    warn "Your user cannot use Docker yet; using sudo for this install."
    info "To use the shellmentor command without sudo later: sudo usermod -aG docker $USER, then sign out and in."
    DOCKER=(sudo docker)
    docker_ok || die "Docker is not working (sudo docker info failed)."
  else
    run sudo systemctl start docker || true
    wait_for 60 "Docker" docker_ok || die "Docker is installed but not running. Start it (sudo systemctl start docker) and run this again."
  fi
fi
[ "$DRY" = 0 ] && ok "Docker $("${DOCKER[@]}" version -f '{{.Server.Version}}' 2>/dev/null), Compose $("${DOCKER[@]}" compose version --short 2>/dev/null)"

# ---------------------------------------------------------------- 3. your AI
step "Your AI mentor"
ollama_up()   { curl -fs -m 3 -o /dev/null http://127.0.0.1:11434/api/version; }
lmstudio_up() { curl -fs -m 3 -o /dev/null http://127.0.0.1:1234/v1/models; }
LMS="$(command -v lms || true)"; [ -z "$LMS" ] && [ -x "$HOME/.lmstudio/bin/lms" ] && LMS="$HOME/.lmstudio/bin/lms"
if [ -z "$AI" ]; then
  if have ollama || ollama_up; then AI=ollama; ok "Found Ollama"
  elif [ -n "$LMS" ] || lmstudio_up; then AI=lmstudio; ok "Found LM Studio"
  else
    info "No local AI found. ShellMentor can set one up for you."
    case "$(choose "Which AI should ShellMentor use?" 1 \
      "Install Ollama for me (recommended: free, automatic, works offline)" \
      "Free cloud AI with FreeLLMAPI (no model download; needs internet and free accounts)" \
      "I will install LM Studio myself (opens its download page)" \
      "No local AI for now (the built-in Guide, or your own API key)")" in
      1) AI=ollama ;; 2) AI=freellmapi ;; 3) AI=lmstudio ;; *) AI=none ;;
    esac
  fi
fi
# a model that fits this computer's memory (CPU-only machines need the smaller ones)
if [ -z "$MODEL" ]; then
  if [ "$RAM_GB" -lt 7 ]; then MODEL=qwen2.5:1.5b; elif [ "$RAM_GB" -lt 16 ]; then MODEL=qwen2.5:3b; else MODEL=qwen2.5:7b; fi
  [ "$AI" = lmstudio ] && MODEL="$(echo "$MODEL" | sed 's/:/-/')-instruct"
  [ "$AI" = freellmapi ] && MODEL=auto
fi

case "$AI" in
  ollama)
    if ! have ollama && ! ollama_up; then
      ask "Install Ollama from ollama.com?" Y || die "Run again with --ai none to continue without a local AI."
      if [ "$OS" = Linux ]; then
        if [ "$DRY" = 1 ]; then run "curl -fsSL https://ollama.com/install.sh | sh"; else curl -fsSL https://ollama.com/install.sh | sh; fi
      elif have brew; then
        run brew install ollama && run brew services start ollama
      else
        TMPD="$(mktemp -d)"; run fetch https://ollama.com/download/Ollama-darwin.zip "$TMPD/Ollama.zip"
        run unzip -q "$TMPD/Ollama.zip" -d /Applications && run open -a Ollama
      fi
    fi
    if [ "$DRY" = 0 ] && ! ollama_up; then
      info "Starting Ollama…"
      if [ "$OS" = Darwin ]; then open -a Ollama 2>/dev/null || (nohup ollama serve >/dev/null 2>&1 &)
      elif have systemctl && systemctl list-unit-files ollama.service >/dev/null 2>&1; then sudo systemctl start ollama || true
      else nohup ollama serve >"$SM_HOME.ollama.log" 2>&1 & fi
      wait_for 60 "Ollama" ollama_up || die "Ollama did not start. Run 'ollama serve' in another terminal, then run this again."
    fi
    [ "$DRY" = 0 ] && ok "Ollama $(curl -fsS -m 3 http://127.0.0.1:11434/api/version | sed 's/.*"version":"\([^"]*\)".*/\1/') is running"
    if [ "$DRY" = 0 ] && curl -fsS -m 5 http://127.0.0.1:11434/api/tags | grep -q "\"name\":\"$MODEL\""; then
      ok "Model $MODEL is already downloaded"
    else
      info "Downloading the model $MODEL (picked for ${RAM_GB} GB memory; change it later in Settings)…"
      run ollama pull "$MODEL"
    fi
    ;;
  lmstudio)
    if [ -z "$LMS" ] && ! lmstudio_up; then
      info "Install LM Studio from https://lmstudio.ai, open it once, then come back here."
      if [ "$OS" = Darwin ]; then run open https://lmstudio.ai/download; elif have xdg-open; then run xdg-open https://lmstudio.ai/download >/dev/null 2>&1 || true; fi
      if [ -r /dev/tty ] && [ "$YES" = 0 ]; then printf '    Press Enter when LM Studio is installed and open… ' >/dev/tty; read -r _ </dev/tty || true; fi
      LMS="$(command -v lms || true)"; [ -z "$LMS" ] && [ -x "$HOME/.lmstudio/bin/lms" ] && LMS="$HOME/.lmstudio/bin/lms"
    fi
    if [ -n "$LMS" ]; then
      run "$LMS" server start || true
      info "Downloading the model $MODEL in LM Studio…"
      run "$LMS" get "$MODEL" || warn "Could not download $MODEL with lms; pick a model in LM Studio's Discover tab."
    fi
    [ "$DRY" = 0 ] && { wait_for 30 "LM Studio's server" lmstudio_up && ok "LM Studio's server is running" ||
      warn "LM Studio's server is not answering. In LM Studio: Developer → Start server (port 1234)."; }
    ;;
  freellmapi)
    info "FreeLLMAPI runs next to ShellMentor and passes your questions to free AI services"
    info "(Groq, Google Gemini, Cerebras, Mistral, OpenRouter …) using free accounts you make yourself."
    info "Your questions and terminal lines then go over the internet to those services."
    ok "No model to download" ;;
  none) info "No local AI: ShellMentor's built-in Guide will teach you; you can add an AI later." ; MODEL="" ;;
  *) die "--ai must be ollama, lmstudio, freellmapi or none" ;;
esac

# ---------------------------------------------------------------- 4. ShellMentor itself
step "Getting ShellMentor"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
APP="$SM_HOME/app"
run mkdir -p "$SM_HOME"
if [ -z "$BUNDLE" ] && [ -n "$HERE" ] && [ -f "$HERE/../docker/docker-compose.local.yml" ]; then
  SRC="$(cd "$HERE/.." && pwd)"; ok "Installing from $SRC"
else
  if [ -z "$BUNDLE" ]; then
    case "$SHELLMENTOR_URL" in __*) die "No download address set. Use the install command from the ShellMentor website, or --bundle FILE." ;; esac
    BUNDLE="$SHELLMENTOR_URL/download/shellmentor-local.tar.gz"
  fi
  TMPD="$(mktemp -d)"; trap 'rm -rf "$TMPD"' EXIT
  case "$BUNDLE" in
    http*://*)
      info "Downloading $BUNDLE"
      fetch "$BUNDLE" "$TMPD/b.tgz" && fetch "$BUNDLE.sha256" "$TMPD/b.sha256" || die "Download failed."
      want="$(awk '{print $1}' "$TMPD/b.sha256")" ;;
    *) cp "$BUNDLE" "$TMPD/b.tgz"; want="$( [ -f "$BUNDLE.sha256" ] && awk '{print $1}' "$BUNDLE.sha256" || true)" ;;
  esac
  got="$( (have sha256sum && sha256sum "$TMPD/b.tgz" || shasum -a 256 "$TMPD/b.tgz") | awk '{print $1}')"
  if [ -n "$want" ]; then [ "$got" = "$want" ] || die "The download is damaged (checksum mismatch). Run this again."; ok "Checksum verified"; fi
  mkdir -p "$TMPD/x" && tar -xzf "$TMPD/b.tgz" -C "$TMPD/x"
  SRC="$TMPD/x/shellmentor"
  [ -f "$SRC/docker/docker-compose.local.yml" ] || die "This bundle is not a ShellMentor local edition."
fi
if [ "$SRC" != "$APP" ] && [ "$DRY" = 0 ]; then
  rm -rf "$APP.new" && cp -R "$SRC" "$APP.new"
  [ -d "$APP" ] && { rm -rf "$APP.old"; mv "$APP" "$APP.old"; }
  mv "$APP.new" "$APP"
fi
VERSION="$(cat "$APP/VERSION" 2>/dev/null || echo dev)"
ok "ShellMentor $VERSION in $APP"

# ---------------------------------------------------------------- 5. configuration (secrets stay on this computer)
step "Configuring"
ENVF="$SM_HOME/shellmentor.env"
port_free() { ! (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }
if [ -f "$ENVF" ]; then
  ok "Keeping your settings in $ENVF"
  PORT="$(sed -n 's/^HTTPS_PORT=//p' "$ENVF")"
else
  if [ -z "$PORT" ]; then PORT=8443; while ! port_free "$PORT"; do PORT=$((PORT + 1)); [ "$PORT" -gt 8499 ] && die "No free port between 8443 and 8499; use --port."; done; fi
  if [ "$OS" = Linux ]; then
    BRIDGE_IP="$("${DOCKER[@]}" network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}' 2>/dev/null || echo 172.17.0.1)"
    PROFILES=linux OLLAMA_HOST_URL=http://host.docker.internal:11445 LMS_HOST_URL=http://host.docker.internal:11446/v1
  else
    BRIDGE_IP=127.0.0.1 PROFILES= OLLAMA_HOST_URL=http://host.docker.internal:11434 LMS_HOST_URL=http://host.docker.internal:1234/v1
  fi
  if [ "$DRY" = 0 ]; then
    umask 077
    cat >"$ENVF" <<EOF
# ShellMentor local edition settings, written by the installer.
# Private: it holds this install's secrets. Change HTTPS_PORT here, then: shellmentor restart
COMPOSE_PROJECT_NAME=$PROJECT
COMPOSE_PROFILES=$PROFILES
SHELLMENTOR_ENV_FILE=$ENVF
SHELLMENTOR_HOME=$SM_HOME
DEPLOYMENT_TARGET=PRODUCTION
LOCAL_EDITION=1
HTTPS_PORT=$PORT
ALLOWED_HOSTS=localhost,127.0.0.1
CSRF_TRUSTED_ORIGINS=https://localhost:$PORT,https://127.0.0.1:$PORT
TERM_ALLOWED_ORIGINS=https://localhost:$PORT,https://127.0.0.1:$PORT
DJANGO_SECRET_KEY=$(rand_hex 32)
POSTGRES_DB=shellmentor
POSTGRES_USER=shellmentor
POSTGRES_PASSWORD=$(rand_hex 24)
POSTGRES_HOST=db
REDIS_URL=redis://redis:6379/0
SANDBOX_RUNNER_URL=http://sandbox-runner:8090
SANDBOX_RUNNER_TOKEN=$(rand_hex 32)
TERM_TICKET_SECRET=$(rand_hex 32)
SETUP_UNLOCK_CODE=$(rand_hex 8)
LOCAL_RECOMMENDED_MODEL=$MODEL
LAB_NAMESPACE=$PROJECT
NGINX_TARGET=prod
OLLAMA_URL=http://ollama:11434
HOST_OLLAMA_URL=$OLLAMA_HOST_URL
HOST_LMSTUDIO_URL=$LMS_HOST_URL
DOCKER_BRIDGE_IP=$BRIDGE_IP
OLLAMA_BRIDGE_PORT=11445
LMSTUDIO_BRIDGE_PORT=11446
OLLAMA_MODELS_DIR=$SM_HOME/models
HOST_UID=$(id -u)
HOST_GID=$(id -g)
EOF
    umask 022
    mkdir -p "$SM_HOME/models"
  fi
  [ "$DRY" = 1 ] && info "Would save settings to $ENVF (port $PORT)" || ok "Settings saved to $ENVF (port $PORT)"
fi

# FreeLLMAPI: its compose profile, its own encryption key and the address ShellMentor uses
enable_freellmapi() {
  local f="$1" profiles
  grep -q '^FREELLMAPI_ENCRYPTION_KEY=' "$f" || echo "FREELLMAPI_ENCRYPTION_KEY=$(rand_hex 32)" >>"$f"
  grep -q '^FREELLMAPI_URL=' "$f" || echo "FREELLMAPI_URL=http://freellmapi:3001/v1" >>"$f"
  profiles="$(sed -n 's/^COMPOSE_PROFILES=//p' "$f")"
  case ",$profiles," in *,freellmapi,*) ;; *)
    sed -i.bak "s/^COMPOSE_PROFILES=.*/COMPOSE_PROFILES=${profiles:+$profiles,}freellmapi/" "$f" && rm -f "$f.bak" ;;
  esac
}
if [ "$AI" = freellmapi ]; then
  if [ "$DRY" = 1 ]; then info "Would turn on FreeLLMAPI in $ENVF"; else enable_freellmapi "$ENVF"; ok "FreeLLMAPI turned on"; fi
fi

# this install's own HTTPS certificate for localhost
CERTS="$SM_HOME/certs"
if [ ! -f "$CERTS/dev.crt" ] && [ "$DRY" = 0 ]; then
  mkdir -p "$CERTS"
  cnf="$(mktemp)"; printf '[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=ShellMentor on this computer\n[ext]\nsubjectAltName=DNS:localhost,IP:127.0.0.1\nbasicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,digitalSignature,keyCertSign\nextendedKeyUsage=serverAuth\n' >"$cnf"
  if have openssl; then
    openssl req -x509 -nodes -newkey rsa:2048 -days 825 -keyout "$CERTS/dev.key" -out "$CERTS/dev.crt" -config "$cnf" 2>/dev/null
  else
    "${DOCKER[@]}" run --rm -u "$(id -u):$(id -g)" -v "$CERTS:/out" -v "$cnf:/cnf:ro" alpine/openssl req -x509 -nodes -newkey rsa:2048 -days 825 -keyout /out/dev.key -out /out/dev.crt -config /cnf 2>/dev/null
  fi
  rm -f "$cnf"; chmod 600 "$CERTS/dev.key"
  ok "Made an HTTPS certificate for https://localhost:$PORT"
fi

compose() { "${DOCKER[@]}" compose -p "$PROJECT" --env-file "$ENVF" -f "$APP/docker/docker-compose.yml" -f "$APP/docker/docker-compose.local.yml" "$@"; }

# ---------------------------------------------------------------- 6. build and start
step "Building ShellMentor (the first time takes 10–20 minutes)"
run compose --profile build build workbench tools
run compose build
step "Starting"
run compose up -d --remove-orphans
web_up() { curl -ksf -m 5 -o /dev/null "https://localhost:$PORT/api/auth/csrf/"; }
if [ "$DRY" = 0 ]; then
  wait_for 300 "ShellMentor to start" web_up || die "ShellMentor did not start. See: shellmentor logs web"
  ok "Running at https://localhost:$PORT"
fi
info "Getting the practice targets ready (Juice Shop, DVWA)…"
for img in bkimminich/juice-shop:latest vulnerables/web-dvwa:latest; do run "${DOCKER[@]}" pull -q "$img" >/dev/null || warn "Could not download $img now; it downloads on the first lab."; done

if [ "$AI" != none ] && [ "$DRY" = 0 ]; then
  if compose exec -T web python manage.py local_ai "--$AI" --model "$MODEL" </dev/null; then
    if [ "$AI" = freellmapi ]; then ok "ShellMentor uses FreeLLMAPI (model: auto)"; else ok "ShellMentor uses your $AI ($MODEL)"; fi
  else warn "ShellMentor cannot reach your $AI yet; finish this on the setup page."; fi
fi

# ---------------------------------------------------------------- 7. the shellmentor command
step "Adding the shellmentor command"
BIN="$HOME/.local/bin"
run mkdir -p "$BIN"
if [ "$DRY" = 0 ]; then
  sed -e "s#^SM_HOME=.*#SM_HOME=\"\${SHELLMENTOR_HOME:-$SM_HOME}\"#" -e "s#^SHELLMENTOR_URL=.*#SHELLMENTOR_URL=\"$SHELLMENTOR_URL\"#" \
    "$APP/installer/shellmentor" >"$BIN/shellmentor"
  chmod 755 "$BIN/shellmentor"
  [ "${DOCKER[0]}" = sudo ] && echo "SHELLMENTOR_SUDO=1" >>"$ENVF"
fi
ok "$BIN/shellmentor  (try: shellmentor status)"
case ":$PATH:" in *":$BIN:"*) ;; *) warn "Add $BIN to your PATH to type 'shellmentor' anywhere." ;; esac

if [ "$TRUST" = 1 ] && [ "$DRY" = 0 ]; then
  "$BIN/shellmentor" trust-cert || warn "Could not add the certificate; your browser will ask once instead."
fi

# ---------------------------------------------------------------- done
URL="https://localhost:$PORT/install"
CODE="$( [ -f "$ENVF" ] && sed -n 's/^SETUP_UNLOCK_CODE=//p' "$ENVF" || echo '(dry run)')"
cat <<EOF

  ${G}▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬${N}
  ${B}ShellMentor is installed.${N}

  1. Open ${B}$URL${N}
  2. Enter this unlock code:  ${Y}${B}$CODE${N}
     (shown again any time with: shellmentor unlock-code)
  3. Create your admin account and start learning.
EOF
[ "$AI" = freellmapi ] && cat <<EOF

  ${B}Free cloud AI:${N} open ${B}http://localhost:3001${N} (FreeLLMAPI), create its account,
  add your free keys on its Keys page, then paste its unified key on the
  setup page's AI step.
EOF
cat <<EOF

  Your browser will warn once about the certificate: it was made on this
  computer for localhost. Choose "Advanced", then continue to localhost.
  (Or run: shellmentor trust-cert)
  ${G}▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬${N}
EOF
if [ "$OPEN" = 1 ] && [ "$DRY" = 0 ]; then
  if [ "$OS" = Darwin ]; then open "$URL"; elif have xdg-open; then xdg-open "$URL" >/dev/null 2>&1 || true; fi
fi
exit 0
}
