"""A placeholder score made from nothing but maths (no samples, no rights to clear): a low drone in D, a slow pulse,
swells into each scene and hits on the beats the picture lands on. Then it mixes the score under the voice.

python scripts/temp_score.py --film mukadma <video in> <video out>

Hits are placed on word times (words.json indices), so they move with a new take. Replace the whole thing with music you
choose (ElevenLabs music or a licensed track) once you've listened: this is only there so the draft isn't silent.
"""
import json, subprocess, sys
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from _common import Film, film_name, args_without_film
import numpy as np, scipy.io.wavfile as wf

SR = 44100
f = Film(film_name())
W = json.loads(f.words.read_text(encoding='utf-8'))
s = lambda i: W[i]['s']
dur = W[-1]['e'] + 1.6
n = int(dur * SR)
t = np.arange(n) / SR
rng = np.random.default_rng(1962)

# the drone: D2 and A2 with slow beating, a dark filtered noise bed
d = 0.5 * np.sin(2 * np.pi * 73.42 * t) + 0.35 * np.sin(2 * np.pi * 73.9 * t) + 0.3 * np.sin(2 * np.pi * 110.0 * t + 0.4 * np.sin(2 * np.pi * 0.07 * t))
noise = rng.standard_normal(n)
k = int(SR * 0.004)
dark = np.convolve(noise, np.ones(k) / k, mode='same') * 0.6
bed = (d + dark) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.05 * t) ** 2)

# a pulse: a soft low thump at 66 bpm, louder in the tense scenes (3 to 7)
pulse = np.zeros(n)
beat = 60 / 66
thump_t = np.arange(int(0.18 * SR)) / SR
thump = np.sin(2 * np.pi * (55 - 25 * thump_t / 0.18) * thump_t) * np.exp(-thump_t * 22)
P = [0, 33, 69, 119, 167, 222, 260, 305, 344, 394]
tense = lambda x: 1.0 if s(P[2]) <= x < s(P[7]) else 0.45
for b in np.arange(0.4, dur - 0.5, beat):
    i = int(b * SR)
    pulse[i:i + len(thump)] += thump[: n - i] * tense(b)

# hits: a low boom with a bright transient, on the beats the picture lands on
hits = np.zeros(n)
def boom(at, gain=1.0, pitch=48):
    L = int(2.2 * SR)
    x = np.arange(L) / SR
    b = np.sin(2 * np.pi * pitch * x * (1 - 0.25 * x / 2.2)) * np.exp(-x * 2.4) + 0.25 * rng.standard_normal(L) * np.exp(-x * 30)
    i = int(at * SR)
    hits[i:i + L] += (b * gain)[: n - i]
for idx, g in [(0, 1.0), (28, 0.6), (29, 0.6), (30, 0.7), (54, 0.5), (63, 0.7), (69, 0.8), (119, 0.8), (167, 0.8), (266, 1.1), (276, 0.7), (297, 0.6), (317, 0.7), (337, 0.9), (341, 0.6), (388, 0.8), (415, 0.7)]:
    boom(s(idx) - 0.02, g)
# the radio's order: a short burst of static
i0 = int((s(258) - 0.25) * SR)
st = rng.standard_normal(int(0.5 * SR)) * np.exp(-np.arange(int(0.5 * SR)) / SR * 6) * 0.5
hits[i0:i0 + len(st)] += st[: n - i0]
# the phone: two short rings
for r0 in (s(211), s(211) + 0.7):
    L = int(0.4 * SR)
    x = np.arange(L) / SR
    i = int(r0 * SR)
    hits[i:i + L] += (0.18 * np.sign(np.sin(2 * np.pi * 22 * x)) * np.sin(2 * np.pi * 900 * x) * (x < 0.38))[: n - i]

# swells into each scene: the bed rises over the last 1.5 s before a new paragraph
sw = np.ones(n)
for p in P[1:]:
    a, b = int((s(p) - 1.5) * SR), int(s(p) * SR)
    sw[a:b] += np.linspace(0, 0.8, b - a)
score = 0.32 * bed * sw + 0.5 * pulse + 0.55 * hits
fade = np.minimum(1, np.minimum(t / 0.3, (dur - t) / 1.2))
score *= fade
score = score / np.abs(score).max() * 0.9
pub = f.pub
wf.write(pub / 'score_temp.wav', SR, (score * 32767).astype(np.int16))

src, dst = [a for a in args_without_film() if not a.startswith('--')][:2]
# the voice on top, the score ducked under it (sidechain), loudness to -14 LUFS
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-i', str(f.voice), '-i', str(pub / 'score_temp.wav'), '-filter_complex',
                '[1:a]aformat=channel_layouts=mono,volume=1.0,asplit=2[v][sc];[2:a]volume=0.55[m];[m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md];'
                '[v][md]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]',
                '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', dst], check=True)
print(f'score {dur:.1f} s -> {pub / "score_temp.wav"}; mixed -> {dst}')
