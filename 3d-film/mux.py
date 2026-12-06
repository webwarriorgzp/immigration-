import json, sys, wave, subprocess, numpy as np
sys.path.insert(0, '/home/user/immigration-/.claude/skills/ai-history-shorts/scripts')
from assemble import sound_bed
sr = 44100; cfg = json.load(open('shots.json')); cuts = [0.0]
for s in cfg['shots']: cuts.append(cuts[-1] + s['dur'])
total = cuts[-1]; sound_bed(cuts[:-1], total, cfg['title']['from'], 'bed.wav')
with wave.open('bed.wav') as w: bed = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, 2).astype(np.float32) / 32767
N = len(bed); sfx = np.zeros(N); rng = np.random.default_rng(5)
def add(at, sig, g=1.0):
    i = int(at * sr); e = min(N, i + len(sig))
    if i < N: sfx[i:e] += sig[:e - i] * g
def shot(g=.5):  # rifle / MG crack
    n = int(.18 * sr); t = np.arange(n) / sr; s = rng.standard_normal(n) * np.exp(-t / .025); s += np.sin(2 * np.pi * 90 * t) * np.exp(-t / .05) * .8; return s * g
def boom(g=1.0, dur=2.2):
    n = int(dur * sr); t = np.arange(n) / sr; w = rng.standard_normal(n); k = np.exp(-np.arange(800) / 150); k /= k.sum(); lo = np.convolve(w, k, 'same') * 6
    s = lo * np.exp(-t / .6) + np.sin(2 * np.pi * (40 + 40 * np.exp(-t / .1)) * t) * np.exp(-t / .5) * 1.2 + w * np.exp(-t / .03) * .5; return s * g
def burst(a, b, rate, g):
    t = a
    while t < b: add(t, shot(g)); t += 1 / rate * (.8 + rng.random() * .4)
C = lambda i: cuts[i - 1]
burst(C(3) + .9, C(4), 13, .35)                       # shot 3 MG
for i, dt in enumerate([1.3, 1.85, 2.4]): add(C(3) + dt, boom(.35, 1.2))
burst(C(11), C(12) + 1.0, 16, .4); [add(C(11) + .5 + i * .7, boom(.6)) for i in range(3)]
burst(C(12), C(14), 6, .18)                           # distant fire under 12-13
for f in (.35, 2.05): add(C(15) + f, boom(1.4, 2.6)); add(C(15) + f + .9, boom(.6, 2.0))
burst(C(14), C(15), 3, .12)
mix = bed[:, 0] + np.tanh(sfx) * .55
vo_off = int(.3 * sr)
pcm = (np.clip(np.stack([mix, mix], 1), -1, 1) * 32767).astype(np.int16)
with wave.open('fx.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'fx.wav', '-i', '../vo/vo.mp3', '-filter_complex',
  '[1:a]adelay=300|300,volume=1.7,aformat=channel_layouts=stereo[v];[0:a][v]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]',
  '-map', '[a]', '-t', str(total), 'mix.wav'], check=True)
print('ok', total)
