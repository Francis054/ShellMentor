#!/usr/bin/env bash
# Builds what the website's Download section serves, into installer/dist/:
#   shellmentor-local.tar.gz (+ .sha256)   the whole platform, source form (built on the learner's computer)
#   install.sh, install.ps1                 the installers, pointed at this site
#   ShellMentor-Setup.exe                   Windows double-click installer (NSIS; needs makensis)
#   ShellMentor-Setup-macOS.zip             macOS: "Install ShellMentor.command" (double-click)
#   ShellMentor-Setup-Linux.deb             Debian/Ubuntu: adds "ShellMentor Setup" to the apps menu (needs dpkg-deb)
#   SHA256SUMS
# The double-click installers carry only the install script (KB, not GB): Docker, Ollama, the
# AI model and ShellMentor are downloaded on the learner's computer while they run.
#   VERSION
# Usage: installer/make-bundle.sh https://shellmentor.example   (the site's public address)
set -euo pipefail
URL="${1:?usage: make-bundle.sh https://your-shellmentor-site}"
case "$URL" in https://*) ;; *) echo "The address must start with https://" >&2; exit 2 ;; esac
URL="${URL%/}"
APP="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$APP/installer/dist"
VERSION="$(date -u +%Y.%m.%d.%H%M)"
STAGE="$(mktemp -d)"; trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$STAGE/shellmentor" "$DIST"

# Only what the local edition needs. Never secrets: docker/.env* (this server's settings) stay out.
tar -C "$APP" -cf - \
  --exclude='docker/.env*' --exclude='docker/example.env*' --exclude='node_modules' --exclude='dist' --exclude='__pycache__' \
  --exclude='.pytest_cache' --exclude='staticfiles' --exclude='*.pyc' --exclude='.vite' \
  --exclude='installer/dist' --exclude='installer/launchers' --exclude='coverage' \
  backend content docker frontend sandbox_runner term_gateway installer CLAUDE.md API.md \
  | tar -C "$STAGE/shellmentor" -xf -
echo "$VERSION" >"$STAGE/shellmentor/VERSION"
# belt and braces: fail if a real settings file slipped in
if find "$STAGE/shellmentor" -name '.env' -o -name '.env.dev' -o -name '.env.prod' -o -name 'shellmentor.env' | grep -q .; then
  echo "Refusing: a settings file with secrets is in the bundle." >&2; exit 1
fi
sed -i.bak "s#__SHELLMENTOR_URL__#$URL#g" "$STAGE/shellmentor/installer/install.sh" "$STAGE/shellmentor/installer/shellmentor" "$STAGE/shellmentor/installer/install.ps1"
rm -f "$STAGE"/shellmentor/installer/*.bak

tar -C "$STAGE" -czf "$DIST/shellmentor-local.tar.gz" shellmentor
(cd "$DIST" && { sha256sum shellmentor-local.tar.gz 2>/dev/null || shasum -a 256 shellmentor-local.tar.gz; } >shellmentor-local.tar.gz.sha256)
cp "$STAGE/shellmentor/installer/install.sh" "$STAGE/shellmentor/installer/install.ps1" "$DIST/"

# ---- double-click installers
L="$APP/installer/launchers"
rm -f "$DIST/ShellMentor-Setup.exe" "$DIST/ShellMentor-Setup-macOS.zip" "$DIST/ShellMentor-Setup-Linux.deb"

if command -v makensis >/dev/null 2>&1; then
  (cd "$L" && makensis -V2 -DVERSION="$VERSION" -DSRC="$DIST" -DOUT="$DIST/ShellMentor-Setup.exe" windows.nsi)
else
  echo "makensis not found: skipping ShellMentor-Setup.exe (apt install nsis)" >&2
fi

MAC="$STAGE/mac"; mkdir -p "$MAC"
{ cat "$L/macos.command.head"; tail -n +2 "$DIST/install.sh"; } >"$MAC/Install ShellMentor.command"
chmod 755 "$MAC/Install ShellMentor.command"
(cd "$MAC" && zip -q -X "$DIST/ShellMentor-Setup-macOS.zip" "Install ShellMentor.command")

if command -v dpkg-deb >/dev/null 2>&1; then
  D="$STAGE/deb"
  install -Dm755 "$L/shellmentor-setup" "$D/usr/bin/shellmentor-setup"
  install -Dm755 "$DIST/install.sh" "$D/usr/share/shellmentor-setup/install.sh"
  install -Dm644 "$L/shellmentor-setup.desktop" "$D/usr/share/applications/shellmentor-setup.desktop"
  install -Dm644 "$L/shellmentor.png" "$D/usr/share/icons/hicolor/256x256/apps/shellmentor.png"
  mkdir -p "$D/DEBIAN"
  cat >"$D/DEBIAN/control" <<CONTROL
Package: shellmentor-setup
Version: $VERSION
Architecture: all
Maintainer: ShellMentor <noreply@localhost>
Depends: bash, curl, ca-certificates, tar, gzip
Recommends: openssl
Section: education
Priority: optional
Homepage: $URL
Description: ShellMentor installer: hands-on cybersecurity labs with a private AI mentor
 Adds "ShellMentor Setup" to the apps menu and the shellmentor-setup command.
 Run it as your normal user: it installs Docker and Ollama with your OK,
 downloads an AI model sized to this computer's memory, then downloads,
 builds and starts ShellMentor at https://localhost:8443.
CONTROL
  cat >"$D/DEBIAN/postinst" <<'POSTINST'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database -q /usr/share/applications || true; fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then gtk-update-icon-cache -q /usr/share/icons/hicolor || true; fi
echo 'ShellMentor Setup is installed. Open "ShellMentor Setup" from your apps menu, or run: shellmentor-setup'
POSTINST
  chmod 755 "$D/DEBIAN/postinst"
  dpkg-deb --root-owner-group -Zxz --build "$D" "$DIST/ShellMentor-Setup-Linux.deb" >/dev/null
else
  echo "dpkg-deb not found: skipping ShellMentor-Setup-Linux.deb" >&2
fi

echo "$VERSION" >"$DIST/VERSION"
(cd "$DIST" && { sha256sum install.sh install.ps1 shellmentor-local.tar.gz ShellMentor-Setup* 2>/dev/null || shasum -a 256 install.sh install.ps1 shellmentor-local.tar.gz ShellMentor-Setup*; } >SHA256SUMS)
ls -la "$DIST"
echo "Bundle $VERSION ready. Install command: curl -fsSL $URL/download/install.sh | bash"
