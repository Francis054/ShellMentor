#!/usr/bin/env bash
# Renders the 4K flyers and logo sheet to PNG with headless Chromium.
# Usage: brand/flyer/render.sh   (needs brand/screenshots/*.png from the app)
set -eu
cd "$(dirname "$0")"
KENTE=$(printf '<span></span>%.0s' $(seq 1 48))
MAIN=${MAIN:-../screenshots/04-pentest-terminal-dark.png}
COACH=${COACH:-coach-crop.png}
OUT=../export; mkdir -p "$OUT"
for f in flyer-landscape:3840,2160 flyer-portrait:2160,3840 logo-sheet:3840,2160; do
  name=${f%%:*}; size=${f##*:}
  sed "s|__KENTE__|$KENTE|g; s|__SHOT_MAIN__|$MAIN|; s|__SHOT_COACH__|$COACH|" "$name.html" > ".$name.render.html"
  chromium --headless=new --no-sandbox --disable-gpu --hide-scrollbars --allow-file-access-from-files \
    --force-device-scale-factor=1 --window-size="$size" --virtual-time-budget=4000 \
    --screenshot="$OUT/shellmentor-$name-4k.png" "file://$PWD/.$name.render.html" >/dev/null 2>&1
  rm -f ".$name.render.html"
  echo "$OUT/shellmentor-$name-4k.png"
done
