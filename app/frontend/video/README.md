# Explainer films

Two voiced films on /welcome, played by `Film` in `app/(public)/home/HowItWorks.tsx`:

| Film | Where | Length |
|---|---|---|
| `how-it-works` | "How it works" section | 70 s |
| `install` | Download section, Windows tab: how to install | 82 s |
| `install-mac` | Download section, macOS tab | 82 s |
| `install-linux` | Download section, Linux tab | 82 s |

The three install films share one source, `install.html`: `?os=mac` or
`?os=linux` switches the download, the "open it" step, the setup console and
the prompt (the `OSC` table in that file). Each has its own narration script.

Each film `<film>` has:

| File | What it is |
|---|---|
| `<film>.html` | The film. Every frame is `seek(t)`; open it with `?play` to preview, `?t=31` to freeze a moment. |
| `<film>.narration.json` | The voiceover script: one line per scene, with the seconds it must fit in. It also gives the captions. |

Shared tools: `render.mjs` renders a silent film to `public/video/<film>.mp4`
plus its poster (7–8 minutes); `voiceover.sh` speaks the script, mixes it in
and writes `public/video/<film>.en.vtt`; `voiceover.py` is its speech step
(Kokoro, run in a container).

Rebuild after a change, from `frontend/`:

```sh
node video/render.mjs install    # only if install.html changed
video/voiceover.sh install       # always last: it adds the voice to the rendered film
```

If you change a scene's timing in a film, move the matching `start`/`end` in
its narration script and its chapter list in `HowItWorks.tsx`
(`HOW_CHAPTERS`, `installFilm`) with it. The install films follow
`installer/install.ps1`, `installer/install.sh` and `app/install/page.tsx`: update it when they change.

## The voice

The default voice is **Kokoro** (open neural text-to-speech, Apache 2.0),
voice `bf_emma` (British English, `lang: en-gb`). Change `voice` in the narration script
to try another: `bm_george` is British male; `af_heart` and `am_michael` are
American (set `lang` to `en-us` for those). It is an
AI voice. For a real person's voice, record each line of the narration script as
`voice-human/<film>/00.wav`, `01.wav` … and run `video/voiceover.sh <film> --keep`. Any line
with a recording uses it; the rest stay on the AI voice.

One-time setup of the speech model (about 400 MB, kept outside the repo in
`~/.cache/shellmentor-tts`):

```sh
docker run --rm -v ~/.cache/shellmentor-tts:/cache python:3.14-slim sh -c '
  python -m venv /cache/venv && /cache/venv/bin/pip install kokoro-onnx soundfile &&
  cd /cache && for f in kokoro-v1.0.onnx voices-v1.0.bin; do
    python -c "import urllib.request,sys; urllib.request.urlretrieve(sys.argv[1], sys.argv[2])" \
      https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f $f; done'
```
