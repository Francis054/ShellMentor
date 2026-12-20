"""Synthesise the narration with Kokoro (open neural TTS), one WAV per line.

Run inside the TTS container (see voiceover.sh). Each line is spoken at
natural speed; if it would overrun its slot in narration.json, it is
re-spoken a little faster (never above 1.2x).

  python voiceover.py narration.json OUT_DIR MODEL_DIR
"""
import json
import sys
from pathlib import Path

import soundfile as sf
from kokoro_onnx import Kokoro

spec_path, out_dir, model_dir = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
spec = json.loads(spec_path.read_text())
out_dir.mkdir(parents=True, exist_ok=True)
tts = Kokoro(str(model_dir / "kokoro-v1.0.onnx"), str(model_dir / "voices-v1.0.bin"))

for i, line in enumerate(spec["lines"]):
    slot = line["end"] - line["start"]
    speed = 1.0
    while True:
        samples, rate = tts.create(line["text"], voice=spec["voice"], speed=speed, lang=spec["lang"])
        dur = len(samples) / rate
        if dur <= slot or speed >= 1.2:
            break
        speed = min(1.2, round(speed * dur / slot + 0.01, 2))
    sf.write(out_dir / f"{i:02d}.wav", samples, rate)
    flag = "  (OVERRUNS slot)" if dur > slot else ""
    print(f"{i:02d}  {dur:5.2f}s / slot {slot:4.1f}s  speed {speed}{flag}")
