"""Speaks the lines of lines.json and writes back how long each one lasts.

python3 marketing/station/voice.py <models> station-en late-ru …
<models>: ru_RU-dmitri-medium.onnx (piper) for Russian, kokoro-v1.0.onnx and
voices-v1.0.bin (kokoro-onnx) for English. pip: piper-tts kokoro-onnx soundfile
"""

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

here = Path(__file__).parent
models = Path(sys.argv[1])
out = here / "out"
out.mkdir(exist_ok=True)
films = json.loads((here / "lines.json").read_text("utf8"))


def trim(a, sr, floor=0.004):
    loud = np.where(np.abs(a) > floor)[0]
    return a[max(0, loud[0] - int(0.02 * sr)) : loud[-1] + int(0.08 * sr)]


def russian():
    from piper import PiperVoice, SynthesisConfig

    voice = PiperVoice.load(str(models / "ru_RU-dmitri-medium.onnx"))
    how = SynthesisConfig(length_scale=1.02, noise_scale=0.55, noise_w_scale=0.7)
    return lambda text: (
        np.concatenate([c.audio_float_array for c in voice.synthesize(text, syn_config=how)]),
        voice.config.sample_rate,
    )


def english():
    from kokoro_onnx import Kokoro

    voice = Kokoro(str(models / "kokoro-v1.0.onnx"), str(models / "voices-v1.0.bin"))
    return lambda text: voice.create(text, voice="bf_emma", speed=1.04, lang="en-gb")


speakers = {}
for film in sys.argv[2:]:
    lang = film.rsplit("-", 1)[1]
    if lang not in speakers:
        speakers[lang] = russian() if lang == "ru" else english()
    for n, text in enumerate(films[film]["lines"]):
        a, sr = speakers[lang](text)
        a = trim(a, sr)
        sf.write(out / f"{film}.{n}.wav", a, sr)
        films[film]["seconds"][n] = round(len(a) / sr, 2)
    print(film, films[film]["seconds"])
(here / "lines.json").write_text(json.dumps(films, ensure_ascii=False, indent=2) + "\n", "utf8")
