"""The hall around the voice: own chime, clicks of the flaps, clock, room.

python3 marketing/station/sound.py station-en   (after voice.py and render.mjs)
→ out/station-en.wav. Every sound is computed here, nothing is licensed.
"""

import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
rng = np.random.default_rng(7)
film = sys.argv[1]
out = Path(__file__).parent / "out"
cue = json.loads((out / f"{film}.cue.json").read_text())
mv = cue["moving"]
N = int(cue["total"] * SR)
L = np.zeros(N)
R = np.zeros(N)


def add(x, t, g=1, pan=0):
    i = int(t * SR)
    if i >= N:
        return
    x = x[: N - i]
    L[i : i + len(x)] += x * g * np.sqrt((1 - pan) / 2) * 1.414
    R[i : i + len(x)] += x * g * np.sqrt((1 + pan) / 2) * 1.414


def bp(x, a, b, o=2):
    return sosfilt(butter(o, [a, b], "band", fs=SR, output="sos"), x)


def lp(x, b, o=2):
    return sosfilt(butter(o, b, "low", fs=SR, output="sos"), x)


# hall: short decaying noise
ir = rng.standard_normal(int(1.1 * SR)) * np.exp(-np.arange(int(1.1 * SR)) / SR * 5.2)
ir = bp(ir, 250, 4200)
ir /= np.sqrt((ir**2).sum())


def hall(x, wet):
    y = fftconvolve(x, ir)[: len(x) + int(0.9 * SR)]
    z = np.zeros(len(y))
    z[: len(x)] = x
    return z + wet * y


# own three-tone chime
def bell(f, d=1.5):
    t = np.arange(int(d * SR)) / SR
    return sum(
        a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k)
        for m, a, k in ((1, 1, 2.6), (2, 0.35, 4), (3.01, 0.16, 6), (5.4, 0.05, 10))
    ) * np.minimum(1, t / 0.004)


ch = np.zeros(int(2.3 * SR))
for f, t in ((587.33, 0), (440, 0.3), (739.99, 0.6)):
    b = bell(f)
    i = int(t * SR)
    b = b[: len(ch) - i]
    ch[i : i + len(b)] += b
add(hall(ch, 0.35), 0.02, 0.17)


# split flaps, as many as really move in the picture
def click():
    n = int(0.030 * SR)
    t = np.arange(n) / SR
    x = bp(rng.standard_normal(n), 1500 + rng.random() * 900, 5200) * np.exp(-t * (260 + rng.random() * 160))
    return x * 0.9 + np.sin(2 * np.pi * (190 + rng.random() * 60) * t) * np.exp(-t * 210) * 0.5


bank = [click() for _ in range(24)]
for n, m in enumerate(mv):
    for _ in range(int(min(6, np.ceil(m / 9))) if m else 0):
        add(bank[rng.integers(24)], (n + rng.random()) / 30, 0.045 + rng.random() * 0.055, rng.random() * 1.0 - 0.5)


def whoosh(d=0.75):
    n = int(d * SR)
    x = rng.standard_normal(n)
    e = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    lo = bp(x, 180, 900)
    hi = bp(x, 900, 3600)
    k = np.linspace(0, 1, n)
    return (lo * (1 - k) + hi * k * 0.6) * e


add(whoosh(), cue["open"] - 0.02, 0.22)
add(whoosh(0.6), cue["end"] - 0.05, 0.2)


def thump(f=84):
    t = np.arange(int(0.28 * SR)) / SR
    return (
        np.sin(2 * np.pi * (f * t + 18 * np.exp(-t * 30) / 30 * 3)) * np.exp(-t * 17)
        + bp(rng.standard_normal(len(t)), 700, 2600) * np.exp(-t * 120) * 0.35
    )


for s in cue["stop"]:
    add(thump(), s - 0.02, 0.42)
add(thump(66), cue["band"], 0.6)
# the clock of the hall: a tick every half second once the plan runs
t = cue["open"] + 0.6
k = 0
while t < cue["end"] + 1.2:
    n = int(0.02 * SR)
    x = bp(rng.standard_normal(n), 2600, 7000) * np.exp(-np.arange(n) / SR * 330)
    add(x, t, 0.075 if k % 2 else 0.12, 0.15 if k % 2 else -0.15)
    if k % 2 == 0:
        tt = np.arange(int(0.22 * SR)) / SR
        add(np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 15) * np.minimum(1, tt / 0.006), t, 0.17)
    t += 0.5
    k += 1
# a quiet hall
amb = lp(np.cumsum(rng.standard_normal(N)) * 0.002, 420)
amb = amb - lp(amb, 60)
amb /= np.abs(amb).max() + 1e-9
add(amb, 0, 0.035)
# the announcer through a loudspeaker
duck = np.ones(N)
for i, s in enumerate(cue["at"]):
    a, sr = sf.read(out / f"{film}.{i}.wav")
    a = resample_poly(a, SR, sr)
    a = bp(a, 190, 6200, 2)
    a = a / np.sqrt((a**2).mean()) * 0.13
    a = np.tanh(a * 1.5) / 1.5
    b, e = int(max(0, s - 0.08) * SR), int((s + len(a) / SR + 0.08) * SR)
    duck[b:e] = 0.55
    add(hall(a, 0.10), s, 1.0)
L *= 1
R *= 1
x = np.stack([L, R], 1)
f = int(0.5 * SR)
x[-f:] *= np.linspace(1, 0, f)[:, None]
x /= max(1, np.abs(x).max() / 0.95)
sf.write(out / f"{film}.wav", x, SR)
print(film, round(len(x) / SR, 2), "peak", round(np.abs(x).max(), 2))
