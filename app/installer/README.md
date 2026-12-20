# ShellMentor local edition: installer

The whole platform on a learner's own computer, set up like Jenkins: run one
command, then finish in the browser with a one-time unlock code.

| File | What it is |
|---|---|
| `install.sh` | Linux and macOS installer (`curl -fsSL <site>/download/install.sh \| bash`) |
| `install.ps1` | Windows 10/11 installer (`irm <site>/download/install.ps1 \| iex`) |
| `shellmentor` | The command the installer adds: start, stop, status, open, logs, unlock-code, ai, trust-cert, update, uninstall |
| `launchers/` | The double-click installers' sources: `windows.nsi` (NSIS → `ShellMentor-Setup.exe`), the Linux `shellmentor-setup` command and menu entry (→ `ShellMentor-Setup-Linux.deb`), the macOS `.command` header (→ `ShellMentor-Setup-macOS.zip`), and the icon |
| `make-bundle.sh` | Builds `dist/` for the website's Download section |
| `../docker/docker-compose.local.yml` | The local edition's compose overrides |

## What the installer does
It asks before every change to the computer (`--yes` answers for you; `--dry-run` only shows them):

1. Checks memory, disk, and that Docker with Compose v2 runs. If Docker is missing, it installs it: Docker's official script on Linux, Docker Desktop through Homebrew or winget on macOS and Windows.
2. Sets up the AI. It uses the Ollama or LM Studio already on the computer. Otherwise it offers to install Ollama (ollama.com's script, Homebrew, or winget). It then downloads a model that fits the computer's memory, which can be changed later:
   - under 7 GB: `qwen2.5:1.5b`;
   - under 16 GB: `qwen2.5:3b`;
   - 16 GB or more: `qwen2.5:7b`.

   Memory is counted in whole GB, rounded down: a "16 GB" laptop reports 15.x and gets the 3b model, which is what CPU-only machines need.

   The AI runs on the host, not in Docker, so it uses the GPU or Apple silicon and keeps the learner's models.

   **Free cloud AI instead** (`--ai freellmapi`, menu option 2):
   - The installer downloads no model. It turns on the `freellmapi` compose service ([FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi)), which sends questions to free AI tiers (Groq, Gemini, Cerebras …) using free accounts the learner makes.
   - The learner adds their free keys at `http://localhost:3001`, then pastes its unified key in `/install`.
   - Questions and terminal lines go over the internet to those services. It is one person's own accounts only.
   - It can be turned on later with `shellmentor ai freellmapi`.
3. Downloads `shellmentor-local.tar.gz` and verifies its SHA-256. It installs to `~/.shellmentor/app`, or `%LOCALAPPDATA%\ShellMentor\app` on Windows, and keeps the previous version as `app.old`.
4. Writes `shellmentor.env` (mode 600) with fresh random secrets and a one-time `SETUP_UNLOCK_CODE`. It also makes this install's own HTTPS certificate for localhost.
5. Builds and starts the stack as compose project `shellmentor` on `https://localhost:8443`, or the first free port up to 8499. It points the app at the local AI (`manage.py local_ai`) and pre-pulls the lab targets.
6. Adds the `shellmentor` command, prints the unlock code and opens `/install`.

## First run in the browser (`/install`)
1. The unlock code, which proves it is the person at this computer.
2. The admin account: an instructor who also learns.
3. The AI model: pick one, or download the recommended one with a progress bar, then test it.

`/api/auth/install/` is closed once any admin exists. It is never open on the online site (`LOCAL_EDITION` is off there).

## Publishing a release
```
installer/make-bundle.sh https://your-site      # writes installer/dist/
```
nginx serves `installer/dist` at `/download/`. The dev compose mounts it; mount it the same way in production. The home page (`/welcome`) shows its Download section, with the copyable install command for the visitor's system, only when `/download/VERSION` is served; without a release, or on a local install, the section and its links stay hidden. The bundle never contains `docker/.env*` or `docker/example.env*`, and the script refuses to build one that does.

## Double-click installers
The home page offers each visitor the file for their system. Each is under 1 MB and carries only the install script; everything big is downloaded while it runs.

| File | Size | What the learner does |
|---|---|---|
| `ShellMentor-Setup.exe` | ~450 KB | Opens it and clicks Install. A PowerShell window runs `install.ps1` and stays open at the end, even after an error. |
| `ShellMentor-Setup-macOS.zip` | ~8 KB | Double-clicks `Install ShellMentor.command`, which opens in Terminal. |
| `ShellMentor-Setup-Linux.deb` | ~45 KB | Installs it, then opens "ShellMentor Setup" from the apps menu, or runs `shellmentor-setup`. It refuses to run as root. |

`make-bundle.sh` builds them with `makensis` (package `nsis`), `zip` and `dpkg-deb`, and skips any whose tool is missing.

They are **not code-signed** yet:
- Windows SmartScreen shows "Windows protected your PC" (More info → Run anyway).
- macOS Gatekeeper asks to confirm it (Control-click → Open, or Open Anyway in Privacy & Security).

Signing needs a code-signing certificate (Windows) and an Apple Developer ID with notarization (macOS).

## Limits
- The local edition is for one computer: it listens on 127.0.0.1 only.
- The certificate is self-made, so the browser warns once unless you run `shellmentor trust-cert`.
- The first build takes 10–20 minutes. Prebuilt images in a registry would cut that to a download, but they need a registry.
