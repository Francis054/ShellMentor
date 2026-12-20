<p align="center">
  <img src="app/frontend/public/brand/shellmentor-mark.svg" width="96" alt="ShellMentor logo">
</p>

<h1 align="center">ShellMentor</h1>

<p align="center">
  <b>Learn cybersecurity the way it is done: in a real terminal.</b><br>
  Hands-on career paths, private practice labs and an AI mentor. Built in Ghana.
</p>

<p align="center">
  <img src="app/brand/screenshots/04-pentest-terminal-dark.png" width="860" alt="A learner's terminal in a ShellMentor penetration-testing mission, with the AI mentor beside it">
</p>

ShellMentor is a self-hosted learning platform for cybersecurity careers. Learners
type real commands in a browser terminal, inside their own isolated lab, against
targets built to be attacked. An AI mentor reads the terminal and gives hints
rather than answers. It can run on a server for a class, or install on a laptop
and work offline.

## What learners get

- **Six career paths**, each built around a real job: penetration testing, SOC
  monitoring, digital forensics, DevSecOps, threat intelligence, and GRC
  (with Ghana's Cybersecurity Act 2020 alongside NIST CSF and ISO 27001).
- **30 terminal missions** with objectives that are checked on the server:
  scan and exploit OWASP Juice Shop and DVWA, triage SOC logs, recover deleted
  files, find secrets in git history, and more.
- **24 short lessons** with quizzes, SOC alert triage and GRC risk exercises.
- **An AI mentor** that steps in when the learner is stuck, powered by one of:
  - the **built-in Guide**: explains each step with no AI model at all;
  - the learner's **own API key** (OpenAI, Claude, Gemini, Groq, Mistral, OpenRouter);
  - a **local model** through Ollama or LM Studio, so nothing leaves the laptop.
  - **free cloud AI** in the local edition, through [FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi):
    the learner's own free Groq, Gemini or Cerebras keys, with no model to download.
- **Progress, streaks and an instructor view** of the whole class.
- **A threat-intel feed** (CISA KEV, NVD, security news) with an AI daily digest.

| | |
|---|---|
| ![Dashboard](app/brand/screenshots/01-dashboard-dark.png) | ![SOC missions](app/brand/screenshots/02-soc-missions-light.png) |
| ![Mission brief](app/brand/screenshots/06-mission-brief-light.png) | ![Objectives and coach](app/brand/screenshots/08-mission-objectives-coach-light.png) |

Short explainer videos (with captions): [how it works](app/frontend/public/video/how-it-works.mp4),
and installing on [Windows](app/frontend/public/video/install.mp4),
[macOS](app/frontend/public/video/install-mac.mp4) or [Linux](app/frontend/public/video/install-linux.mp4).

## Safe by design

The terminal is real, so the safety boundary is the lab, not the command:

- Each learner's workbench is a container with no capabilities, a read-only root
  filesystem and resource limits, on an `internal: true` Docker network with
  no internet access.
- Targets are deliberately vulnerable apps (Juice Shop, DVWA) inside that network.
- Only the sandbox runner may start containers, and only through a restricted
  Docker API proxy. Scope is checked twice, and every request is audited.
- The AI never runs anything. Untrusted text (tool output, feeds, learner input)
  is fenced before it reaches a prompt.
- Labs expire after 60 minutes; one lab per learner.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Django 5.2 LTS, Django REST Framework, PostgreSQL |
| Background jobs | Celery + Redis (AI grading and digests, feed fetches, lab expiry) |
| Frontend | Vite, React, TypeScript, Material UI, React Router, Vitest |
| Labs | Docker workbench (xterm.js → term-gateway → tmux), sandbox runner, socket proxy |
| AI | Ollama, LM Studio, or OpenAI-compatible APIs; built-in Guide without a model |
| Edge | Nginx, HTTPS in every environment |

## Run it for development

You need Docker with Compose v2. From `app/`:

```bash
cp docker/example.env.dev docker/.env.dev        # then fill in the secrets and OLLAMA_MODELS_DIR
./dc --profile build build tools                 # lab tools image (nmap, nuclei, sqlmap, gitleaks)
./dc --profile build build workbench             # the learner's terminal image
./dc build
./dc up -d                                       # migrates and loads the curriculum on start
./dc exec web python manage.py createsuperuser   # the first instructor
```

Open <https://localhost:8443> (the certificate is self-signed for localhost),
then choose an AI model under **Settings → AI models**, or skip it and use the
built-in Guide. `./dc` wraps `docker compose` with the dev files.

Tests:

```bash
./dc run --rm web python -m pytest -q            # backend
python3 -m pytest -q sandbox_runner/tests        # sandbox runner rules (no Docker needed)
cd frontend && npx vitest run                    # frontend
```

## Install on your own computer

The **local edition** installs the whole platform on a learner's laptop, like
Jenkins: one small installer sets up Docker, Ollama and a model sized to the
computer's memory, then the browser finishes the setup with a one-time unlock
code. Windows (`.exe`), macOS (`.zip`) and Linux (`.deb`) installers are built
by `app/installer/make-bundle.sh`. See [`app/installer/README.md`](app/installer/README.md).

## Repository layout

```
app/
  backend/          Django apps: accounts, learning, practice, labs, llm, guide, intel, tutor, audit
  frontend/         React SPA; video/ holds the explainer films' sources and render scripts
  content/          Curriculum as files: tracks (lessons), missions, scenarios, guide
  docker/           Compose files, Nginx, the workbench and lab tools images
  sandbox_runner/   The only service allowed to start lab containers
  term_gateway/     Browser terminal bridge (WebSocket → docker exec)
  installer/        Local edition installers and the shellmentor command
  brand/            Logo, flyer and screenshots
ui-mockup/, web/    The first static UI mockups
```

Missions live in `app/content/missions/<path>/<slug>/` as `mission.yaml`
(brief, objectives, answer key), optional `files/` and `build.sh`, and a
`solution.sh` used only by the tests. See [`app/content/missions/README.md`](app/content/missions/README.md).

## Note for this public repository

The app's design-system theme is not published here:
`app/frontend/src/theme/crystallineMuiTheme.js` (and the mockup's
`web/css/crystalline.css`). The frontend will not build until you add a theme
module at that path that provides the exports declared in
[`crystallineMuiTheme.d.ts`](app/frontend/src/theme/crystallineMuiTheme.d.ts).

Some files contain **deliberately fake secrets**: they are lab material (for
example, the DevSecOps mission where learners find leaked keys with gitleaks)
and test fixtures. None of them grants access to anything.

## Responsible use

ShellMentor teaches offensive techniques so that people can defend systems.
Use them only inside the labs or on systems you are explicitly allowed to test.

## Licence

No licence has been chosen yet, so the default applies: all rights reserved by
the author. Open an issue if you would like to use or contribute to the project.
