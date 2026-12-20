#!/usr/bin/env bash
# Adds the voiceover and captions to public/video/<film>.mp4.
#
#   video/voiceover.sh [film]          synthesise with Kokoro, mix, mux, write captions
#   video/voiceover.sh [film] --keep   reuse the WAVs already in video/voice/<film>/
#
# film is how-it-works (default) or install; its script is <film>.narration.json.
# Your own recording wins: put NN.wav (00.wav, 01.wav …, one per line of the
# script) in video/voice-human/<film>/ and it is used instead of the AI voice.
# Kokoro runs in a throwaway python container; its venv and model files live
# in ~/.cache/shellmentor-tts (about 400 MB), never in the repo.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
film=how-it-works; keep=0
for a in "$@"; do case "$a" in --keep) keep=1 ;; *) film="$a" ;; esac; done
spec="$here/$film.narration.json"
[ -f "$spec" ] || { echo "No script: $spec"; exit 1; }
pub="$here/../public/video"
cache="${SHELLMENTOR_TTS_CACHE:-$HOME/.cache/shellmentor-tts}"
voice="$here/voice/$film"
human="$here/voice-human/$film"
mp4="$pub/$film.mp4"

if [ "$keep" = 0 ]; then
  [ -f "$cache/kokoro-v1.0.onnx" ] || { echo "Kokoro model missing in $cache (see video/README.md)"; exit 1; }
  rm -rf "$voice"; mkdir -p "$voice"
  docker run --rm --network none -u "$(id -u):$(id -g)" \
    -v "$cache:/cache:ro" -v "$here:/work:ro" -v "$voice:/out" \
    python:3.14-slim /cache/venv/bin/python /work/voiceover.py "/work/$film.narration.json" /out /cache
fi

# Build the ffmpeg mix (each line delayed to its start) and the WebVTT captions.
python3 - "$spec" "$voice" "$human" "$pub/$film.en.vtt" > "$voice/mix.args" <<'EOF'
import json, sys, os
spec, voice, human, vtt = sys.argv[1:5]
lines = json.load(open(spec))["lines"]
inputs, chains, labels = [], [], []
for i, l in enumerate(lines):
    own = os.path.join(human, f"{i:02d}.wav")
    inputs.append(own if os.path.exists(own) else os.path.join(voice, f"{i:02d}.wav"))
    ms = int(l["start"] * 1000)
    chains.append(f"[{i+1}:a]aresample=48000,adelay={ms}|{ms}[a{i}]")
    labels.append(f"[a{i}]")
graph = ";".join(chains) + ";" + "".join(labels) + \
    f"amix=inputs={len(lines)}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,apad[aout]"
print("\n".join(inputs)); print("--graph--"); print(graph)

def ts(s):
    return f"{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{s % 60:06.3f}"
with open(vtt, "w") as f:
    f.write("WEBVTT\n\n")
    for i, l in enumerate(lines, 1):
        f.write(f"{i}\n{ts(l['start'])} --> {ts(l['end'])}\n{l['text']}\n\n")
EOF

mapfile -t ins < <(sed '/--graph--/,$d' "$voice/mix.args")
graph="$(sed -n '/--graph--/{n;p}' "$voice/mix.args")"
args=(-y -loglevel error -i "$mp4")
for f in "${ins[@]}"; do args+=(-i "$f"); done
tmp="$pub/.$film.voiced.mp4"
ffmpeg "${args[@]}" -filter_complex "$graph" -map 0:v -map "[aout]" \
  -c:v copy -c:a aac -b:a 128k -ac 1 -shortest -movflags +faststart "$tmp"
mv "$tmp" "$mp4"
echo "voiced: $mp4 ($(du -h "$mp4" | cut -f1)), captions: $pub/$film.en.vtt"
