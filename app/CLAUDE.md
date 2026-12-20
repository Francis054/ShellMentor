# ShellMentor

> **Name:** the product is **ShellMentor** (renamed from "Dey Hack GH" on 2026-12-19). Internal identifiers keep the old `dhgh` prefix on purpose — cookies (`dhgh_theme`), events, CSS file `dhgh.css`, Docker names (`dhgh-lab-*`, `dhgh-workbench`, `dhgh-tools`), compose project `dhgh` — renaming them would log users out and orphan running labs.

A self-hosted cybersecurity learning and practice platform for Ghana. A local LLM, chosen by the instructor, works as a tutor in six disciplines: penetration testing, SOC, threat intelligence, GRC, digital forensics and DevSecOps. Learners:
- take lessons with quizzes (short answers are AI-graded);
- triage SOC alerts and do GRC risk/control exercises;
- follow a live industry-trends feed with an AI daily digest;
- run real tools (nmap, nuclei, sqlmap, gitleaks) in isolated Docker labs against deliberately vulnerable targets.

## Tech Stack

This project follows the PD standard architecture. Only include components that the project actually needs.

- **Backend:** Django 5.2 LTS, Django REST Framework, PostgreSQL
- **Frontend:** Vite + React SPA in TypeScript, React Router (`createBrowserRouter` with loaders), Material-UI, Material React Table, built-in fetch, Vitest. No Node runtime in production.
- **Infrastructure:** Docker Compose, Nginx reverse proxy (HTTPS in every environment)
- **Auth:** email-based login (custom `accounts.User`), roles `learner` and `instructor`
- **Background work:** Celery + Redis. This is required by:
  - LLM grading and digests;
  - tool runs that last minutes;
  - the hourly feed fetches;
  - lab expiry.
- **Project-specific services:**
  - `ollama`: local models; it mounts the host's `~/.ollama/models`.
  - `host-lmstudio-bridge`: the same for LM Studio's server (127.0.0.1:1234 → 172.17.0.1:11436; `HOST_LMSTUDIO_URL=http://host.docker.internal:11436/v1`). LM Studio models appear as `openai:<id>`; embedding models are hidden.
  - `host-ollama-bridge`: socat on the host network, bound to the Docker bridge IP (172.17.0.1:11435, not the LAN), forwarding to the host's own Ollama on 127.0.0.1:11434. The backend reaches it as `http://host.docker.internal:11435` (`HOST_OLLAMA_URL`).
  - `sandbox-runner`: the only component that may start containers.
  - `docker-socket-proxy`: the runner's restricted Docker API.
  - `tools`: a build-only image with the lab tools baked in.
- Not used: Memcached (no caching requirement) and ClamAV (no file uploads).

## Working in This Project

For tasks involving new features, refactors across multiple files, or changes to core architecture, prefer starting with a plan before writing code. For small, well-scoped fixes, proceed directly. If something goes wrong during implementation, stop and re-plan rather than continuing blindly. Identify root causes — avoid temporary or hacky fixes.

### Dependency Management

- **Python (pip):** dependencies are in `backend/requirements.txt` and baked into the image by `docker/django/Dockerfile`. **Never install packages inside a running container.** To add one:
  1. add it to `requirements.txt`;
  2. `./dc build web celery celery-beat`;
  3. `./dc up -d`.
- **Inspecting Python packages:** `./dc exec web python -c "import rest_framework; print(rest_framework.__file__)"`
- **Frontend (npm):** run `cd frontend && npm install <package>` on the host; `node_modules/` is volume-mounted into `frontend-dev`.
- **Lab tools:** pin versions as `ARG`s in `docker/tools/Dockerfile`, then run `./dc --profile build build tools`.

`./dc` is a wrapper for `docker compose --env-file .env.dev -f docker-compose.yml -f docker-compose.dev.yml`, run from `docker/`.

## Project Structure

```
backend/                     Django project root (config/ holds settings, urls, celery)
  config/settings/           base.py (strict), dev.py, prod.py, test.py — chosen by DEPLOYMENT_TARGET
  common/modules.py          the six disciplines: slugs, names, tutor personas
  accounts/                  User (email login, role, level, accepted_terms_at)
  audit/                     AuditEvent — append-only; record(actor, action, detail)
  llm/                       provider gateway (Ollama + OpenAI-compatible), LLMSettings (model per task), SSE, fence()
  tutor/                     ChatSession, Message, persona prompts
  learning/                  Track, Lesson, Question, Attempt, LessonProgress, Activity; grading; load_content command
  practice/                  Scenario, Task, Submission (SOC triage + GRC exercises)
  intel/                     FeedSource, FeedItem, Digest; feed parsers; Celery beat tasks
  labs/                      LabInstance, ToolRun, Finding; catalog (templates/adapters); scope gate; parsers
  guide/                     the built-in Guide (no model): coach, tutor, setup marking; lint.py checks content
content/                     the curriculum: tracks/<module>/*.md (front matter + Markdown), scenarios/<kind>/*.yaml,
                             missions/, guide/ (tools.yaml, glossary.yaml, errors.yaml for the built-in Guide)
sandbox_runner/              runner.py (HTTP service) + adapters.py (argv builder and second scope check)
frontend/                    Vite + React SPA (see API.md for the contract)
docker/                      compose files, django/, nginx/ (+ njs CSP nonce), tools/ (lab tools image)
API.md                       the REST/SSE contract between frontend and backend
```

Each Django app has `models.py`, `admin.py`, `api/{serializers,views,urls}.py` and `tests/`. There are no Django template views: the SPA renders everything, and Django admin is the only server-rendered UI.

## Architecture & Request Routing

```
Request → Nginx (https://localhost:8443)
  ├─ /api/*      → Django (SSE streams: proxy_buffering off)
  ├─ /admin/*    → Django admin
  ├─ /static/*   → Django static files
  ├─ /assets/*   → Vite-hashed bundles (immutable; .map → 404)
  └─ /*          → SPA (prod: try_files … /index.html; dev: Vite dev server with HMR)

Django ──Celery──▶ sandbox-runner ──▶ docker-socket-proxy ──▶ Docker
                       │ creates per-lab network (internal: true, no egress)
                       └ runs dhgh-tools containers on it against the lab targets
```

### Safety model for labs (do not weaken)
1. **The terminal is how learners act** (the pentest page's click-to-run console was removed at the user's request; the typed-adapter run API — `labs/catalog.py` + `sandbox_runner/adapters.py` — still exists but no page uses it). Missions and the free practice lab (`juice-shop`, `dvwa`, `web-pair`) both give a real terminal (xterm.js → `/term/ws` → `term-gateway` → `docker exec` → tmux) in the learner's **workbench** container (`docker/workbench`, image `dhgh-workbench`). The learner may type anything there, so the boundary is the container and network, not the command: the workbench runs as uid 1000 with no capabilities, `no-new-privileges`, a read-only rootfs, tmpfs home/tmp, memory/CPU/PID limits, and sits only on the lab's `internal: true` network. term-gateway is never attached to a lab network; it reaches the workbench only through docker-socket-proxy (`EXEC=1`), and only with a 60-second HMAC ticket (`TERM_TICKET_SECRET`) minted by Django for the lab's owner, re-checking the container's labels.
2. **Two scope gates.** `labs/scope.py` checks before a run is queued. The runner re-checks against its own view of Docker. A target must be a lab target name, or an IP that is both in the lab subnet and a lab target.
3. **Network isolation.** Lab networks are `internal: true`. Tool containers drop all capabilities, run as nobody, and use a read-only rootfs with memory, CPU and PID limits.
4. **Approval tiers.** Passive steps run automatically; active steps need one click; intrusive steps need a written reason. Every request, approval and block is written to `audit`.
5. **The LLM never acts.** The co-pilot only explains and suggests. Its suggestions go through the same gates (`proposed_by: copilot`).
6. **Prompt-injection fencing.** Tool output, feed text, lesson text and learner answers enter prompts only through `llm.providers.fence()`.
7. **Limits.** One lab per learner, and labs expire after 60 minutes (Celery beat `expire_labs`).

### Hands-on missions
`content/missions/<module>/<slug>/` holds `mission.yaml` (brief + objectives + **answer key**), optional `files/` and `build.sh` (baked into the workbench image at `/opt/missions/<slug>/`, copied to `~/missions/` at lab start) and `solution.sh` (never in the image; used by tests). `load_content` loads them into `labs.Mission`/`Objective`; answers are checked server-side (`labs/missions.is_correct`) and stored in `ObjectiveSolve`. The coach also steps in by itself when `src/lib/stuck.ts` sees the learner stuck (3 error lines, 2 wrong answers to one objective, or 8 minutes without progress; at most once per 4 minutes; learners can switch it off). The AI coach (`/api/labs/instances/<id>/coach/prompt/` for the learner's own model, `/coach/` SSE fallback) gets the last ~120 terminal lines from the browser, ANSI-stripped and fenced, plus the mission objectives — never the answers. Rebuild the workbench after changing missions: `./dc --profile build build workbench`.

### LLM
No model is hard-coded. `LLMSettings` (a singleton, edited under Settings → AI models by instructors) holds a default model and per-task overrides for `tutor`, `grading`, `copilot` and `digest`. A model named `openai:<id>` goes to the OpenAI-compatible base URL; any other name goes to Ollama. With no model chosen, every AI feature says so instead of failing. `LLMSettings.ollama_url` picks the Ollama server (this computer's via the bridge, the bundled container, or a custom URL); empty means `OLLAMA_URL`. All Ollama calls go through `LLMSettings.ollama_base()`. After recreating `web`, restart `nginx` (it caches the upstream address).

### Free cloud AI: FreeLLMAPI (local edition only)
[FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi) (MIT) pools free tiers (Groq, Gemini, Cerebras, Mistral, OpenRouter …) behind one OpenAI-compatible `/v1`. It is the compose service `freellmapi`, with profile `freellmapi`, and is pinned to a release tag; bump it deliberately.
- **Running it:** its dashboard is published on 127.0.0.1:3001 only, it sits on the default network only (never a lab network), and its data is in volume `freellmapi-data`, encrypted with `FREELLMAPI_ENCRYPTION_KEY`.
- **Offering it:** `FREELLMAPI_URL` (`http://freellmapi:3001/v1`) turns the option on. When it is empty, the source is not offered; keep it empty on the online site. FreeLLMAPI is single-user, and free tiers must not be shared among learners.
- **The learner's part:** they make the free accounts, add the keys in its dashboard, and paste its unified key into the AI step of `/install` or into Settings → AI models.
- **The key:** stored in `LLMSettings.openai_api_key_enc` (Fernet via `llm.byok`), write-only in the API (`has_openai_key` and `openai_key_hint` only), and never audited. `_openai_headers()` prefers it over the `OPENAI_API_KEY` env.
- **Models:** `list_models()` asks `/models?available=true`, and lists `openai:auto`, `auto:smart` and `auto:fast` first only when a free model is ready. It hides non-chat models.
- **Errors:** 401 and 429 get plain messages, and the response body is never passed on.
- **Commands:** `installer --ai freellmapi` and `shellmentor ai freellmapi` turn it on; `local_ai --freellmapi` sets `openai:auto`, and reads a key only from the `FREELLMAPI_KEY` env.
- **Dev:** `FREELLMAPI_ENCRYPTION_KEY=<hex> FREELLMAPI_URL=http://freellmapi:3001/v1 ./dc --profile freellmapi up -d freellmapi web celery`, then restart nginx.

### Built-in Guide (no AI model)
The online version must teach without any model. When a learner has no own AI and no instructor has chosen a server model, the coach (`instances/<id>/coach/`), the tutor (`sessions/<id>/ask/`), the setup skills check and the mentor plan are answered by the **ShellMentor Guide** (`backend/guide/`): rule-based, not a language model. Order: own model → server model → Guide (`guide.engine.assistant_for`, exposed as `User.assistant`). The coach gives hints in three levels per objective (`hint` → `teach` + plan → full `steps` walkthrough; level stored in `ObjectiveSolve.hints_used`, auto-nudges don't use it up), "next step" picks the first walkthrough step not yet typed, "explain" breaks the last command into tools/flags and recognises output (errors, nmap ports, counts, HTTP status, hydra/john/sqlmap/gitleaks results), and questions route to the glossary, tool notes, error notes or the mission. The tutor answers from the glossary, tools and the best-matching lesson section. Content rules are in `content/guide/README.md`; **teaching text must never contain an answer of that objective or a later one** — `load_missions` refuses it (`guide/lint.py`, also runnable as `python3 backend/guide/lint.py content`). Quiz short answers, practice marking and the digest still need a model.

### Local edition (installer)
`installer/` installs the whole platform on a learner's computer, like Jenkins: `install.sh` (Linux/macOS) or `install.ps1` (Windows) checks or installs Docker, sets up Ollama or LM Studio on the host and downloads a model, builds the stack as compose project `shellmentor` with `docker/docker-compose.local.yml`, and prints a one-time unlock code for `/install` (first admin). Settings live in `~/.shellmentor/shellmentor.env` (`LOCAL_EDITION=1`). `LAB_NAMESPACE` keeps its labs apart from dev's on the same Docker host. `installer/make-bundle.sh <site>` builds `installer/dist/`, served at `/download/`. See `installer/README.md`.

### Learner's own API key (bring your own key)
A learner can use their own account at an AI service instead of a local model: OpenAI, Anthropic Claude, Google Gemini, Groq, OpenRouter, Mistral, or a custom OpenAI-compatible https address (`llm/byok.py`, `PROVIDERS`). The key is **encrypted at rest** (Fernet; `API_KEY_ENCRYPTION_KEY`, or a key derived from `SECRET_KEY` — rotating either makes saved keys unreadable and learners re-enter them), never returned (only `api_key_hint`, the last 4 characters), never logged or put in a URL, and kept out of the admin. The **server** calls the provider (`/api/auth/apikey/`, `models/`, `test/`), so the key never reaches the page. Custom addresses must be https and resolve only to public IPs (SSRF guard on save and on every call; redirects are not followed). Provider error bodies are never passed on (they can echo the key); learners get one plain message per HTTP status. Order of assistants: own local model → own API key → server model → built-in Guide (`guide.engine.assistant_for` / `llm_stream`). With a key, the coach and tutor stream from it, and setup marking and plans use `learning/placement/mark/` and `plan/write/`.

### Learner's own AI and first-run setup
Every learner connects the Ollama or LM Studio on **their own computer** at `/setup`, or uses their own API key, or chooses "Continue with the built-in Guide" (keyword marking from `placement.yaml`'s `guide` groups, template plan) (5 steps: provider → sync and pick a model, Ollama models downloadable in-page → level → 5-question skills check from `content/placement.yaml`, marked by their own AI → a mentor plan written by their AI). `authLoader` redirects learners with `needs_setup` there; instructors are not forced. The browser talks to the learner's model directly (`src/lib/localai.ts`); the backend only builds prompts (`prepare/`, `…/prompt/` endpoints) and stores results, and never fetches the learner's URL. The tutor and lab co-pilot then run on that model, pitched at `User.level` (`tutor/prompts.LEVEL`); quiz/practice marking and the digest stay on the server model (`LLMSettings`). Browsers allow an HTTPS page to call `http://localhost`; the model server must allow the site's origin: Ollama allows `https://localhost:*` by default (otherwise `OLLAMA_ORIGINS=<site origin>`), LM Studio needs "Enable CORS" (`lms server start --cors`). The prod CSP `connect-src` allows `http://localhost:*` and `http://127.0.0.1:*` for this.

## Build & Run

```bash
cp docker/example.env.dev docker/.env.dev      # then fill in secrets and OLLAMA_MODELS_DIR
./dc --profile build build tools               # lab tools image (nmap, nuclei+templates, sqlmap, gitleaks)
./dc build
./dc up -d                                     # web runs migrate + load_content on start
./dc exec web python manage.py createsuperuser # first instructor
```
Open https://localhost:8443 (self-signed certificate) and choose a model under Settings → AI models.

Ports, all bound to 127.0.0.1:
- nginx: 8443 (HTTPS) and 8080 (redirect);
- Postgres: 5434;
- Redis: 6381.

## Testing

```bash
./dc run --rm web python -m pytest -q          # backend
python3 -m pytest -q sandbox_runner/tests      # runner argv/scope rules (no Docker needed)
cd frontend && npx vitest run                  # frontend
```

## Code Style & Linting

- **Python:** Black (line length 88), Flake8 (max-complexity 10, ignores W503/E203), Bandit, isort.
- **JS/TS:** Prettier (88 width, single quotes, trailing commas), ESLint (Airbnb + TypeScript).
- Excluded: `migrations/`, `frontend/node_modules/`, `.cache/`, `settings/`.

## Key Conventions

- LTS and stable versions by default. Current pins:
  - Django 5.2 LTS on Python 3.14 (the newest Python that 5.2 supports);
  - Node 26 LTS, Postgres 19, Redis 8, nginx 1.30, Alpine 3.25.
- **Frontend pins held back on purpose.** MUI stays on 7 (not 9), React Router on 7 (not 8) and Vite on 7 (not 8). The reason is material-react-table 3.2.1, the latest release, which supports MUI 6/7 only. Move up when it supports MUI 9, or replace it. `@mui/icons-material` and `@mui/x-date-pickers` are there only as its peer dependencies; our own code uses inline SVG icons.
- `frontend-dev` uses `node:26-slim` (glibc) because `node_modules/` is shared with the host. An Alpine (musl) image there replaces the native rollup/esbuild binaries and breaks Vitest on the host.
- Configuration comes through python-decouple; `DEPLOYMENT_TARGET` selects the settings.
- API docs (drf-yasg) are at `/__docs__/`, in dev only.
- Curriculum and scenarios live in `content/` as files, reviewed like code. Run `load_content` after editing; it is idempotent and keeps learner progress. Never include answers in API responses (`answer`, `rubric`, `expected` stay server-side).
- ISO/IEC 27001 controls are referenced by number with our own short names only. The standard's text is copyrighted.
- CSP nonces come from Nginx (njs) through `sub_filter` on `__CSP_NONCE__`. MUI/emotion reads the nonce from `<meta property="csp-nonce">`.

## Security

Security is always a priority. Guard against the OWASP Top 10, validate all input with DRF serializers, and never expose secrets or PII in responses or logs.

The PD security table applies unchanged; see `backend/config/settings/base.py`. These are secure in every environment:
- `__Host-` session and CSRF cookies; the Secure, HttpOnly (session) and SameSite=Lax flags;
- sessions end when the browser closes;
- `X_FRAME_OPTIONS=DENY`, nosniff, and the SSL proxy header.

Production adds HSTS preload. Nginx adds the security headers in every location, plus the CSP nonce.

Project-specific rules:
- Sign-up requires accepting the "authorised use only" agreement, stored as `accepted_terms_at`.
- Learners can't change their own role (`role` is read-only on `/api/auth/me/`).
- Every per-learner object (chat sessions, labs, runs, findings, submissions) is looked up with `user=request.user`. Another learner gets a 404.
- The runner token, the Postgres password and the Django secret live only in `docker/.env.dev`/`.env.prod`, never in code.
- The docker-socket-proxy is on an internal network that only the runner joins. Never attach another service to `dockerapi`.

## Design system

The UI uses BV Crystalline (see `../bv-redesign/`) recoloured to the Ghana "Black Star" palette:
- Ghana green #006B3D for the brand;
- gold #FCD20F, as a fill under near-black text only;
- red #CF0921 for danger and critical;
- black-star dark mode;
- a woven green sidebar, a kente stripe under the topbar, and Adinkra icons for Learn (Nyansapo), Findings (Sankofa) and Scope (Dwennimmen).

Rules:
- **Where the tokens live.** `../web/css/tokens.css` is the reference palette, light and dark, checked by `../bv-redesign/scripts/contrast_check.py` with `../web/contrast-pairs.json`. The SPA's values are in `frontend/src/theme/crystallineMuiTheme.js`; it uses the same names and must stay in step with the token file.
- **No raw colours.** Components take colours from the theme (`theme.palette.*`, `theme.palette.dhgh.*`) only, never hex/rgb literals. A new colour is a new token in both light and dark, named `--color-<domain>-<role>`, and goes through the contrast check.
- **Project-specific rules** go in the extensions section at the end of `crystalline.css` (static) or the theme's `dhgh` palette and component overrides (SPA), nowhere else. Reuse the glass card, eyebrow, single focus ring and shadow scale. Don't add a second one.
- The theme cookie is `dhgh_theme`, and the change event is `dhgh:themechange`.

## Design Principles

- **Only build what is needed.**
- **Backend is API-only.**
- **One app per domain.**
- **Keep infrastructure minimal.** Every service above has a concrete requirement.

## Important: Secret Files

Never read `.env*`, `.secrets`, or credential files via Bash commands (cat, grep, head, etc.) even if technically possible. These files are in `.claudeignore`. If you need env values, ask the user directly.
