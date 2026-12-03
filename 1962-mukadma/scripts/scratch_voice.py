"""A free, local scratch narration for timing the film: Meta's MMS Hindi TTS (facebook/mms-tts-hin, CC-BY-NC 4.0).

python scripts/scratch_voice.py --film mukadma

NOT for posting: it is robotic, and its licence is non-commercial. It exists so every shot can be locked to word
times now; when the real voice arrives (your recording through words.py, or ElevenLabs through voice.py), W in
film.ts moves with the new words.json and nothing else has to change.

Writes public/<film>/voice.wav and src/films/<film>/words.json. Each script word keeps its own spelling for the
captions; its time is its share of the sentence, weighted by the length of how it's spoken (numbers and English words
are spoken in Devanagari, SPOKEN below). Every word also carries `para`, the scene (paragraph) it belongs to.
"""
import json, re, sys
import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
from _common import Film, film_name
import numpy as np, scipy.io.wavfile as wf, torch
from transformers import VitsModel, AutoTokenizer

SPOKEN = {
    '1962': 'उन्नीस सौ बासठ', '1961': 'उन्नीस सौ इकसठ', '32': 'बत्तीस', '60': 'साठ', '20': 'बीस',
    'जे.पी': 'जे पी', 'Himalayan': 'हिमालयन', 'Blunder': 'ब्लंडर', 'Henderson': 'हेंडरसन', 'Brooks': 'ब्रुक्स',
}
PAUSE = {',': 0.22, ':': 0.32, '।': 0.42, '?': 0.5, '.': 0.42}
SCENE_GAP = 0.75
SR_OUT = 44100

f = Film(film_name())
text = (f.src / 'script.txt').read_text(encoding='utf-8')
paras = [p.split() for p in re.split(r'\n\s*\n', text.strip())]

m = VitsModel.from_pretrained('facebook/mms-tts-hin')
tok = AutoTokenizer.from_pretrained('facebook/mms-tts-hin')
m.speaking_rate = 0.92
torch.manual_seed(7)
sr = m.config.sampling_rate


def split_tok(raw):
    mm = re.match(r'^["“]*(.*?)([।,:?."”]*)$', raw)
    w, p = mm.group(1), mm.group(2).replace('"', '').replace('”', '')
    if w.endswith('.') and w != 'जे.पी.':
        w, p = w[:-1], '.' + p
    if w == 'जे.पी.':
        w, p = 'जे.पी', '.'
    return w, p


def synth(s):
    x = tok(s, return_tensors='pt')
    with torch.no_grad():
        return m(**x).waveform[0].numpy()


out, words, t = [], [], 0.4
out.append(np.zeros(int(0.4 * sr), np.float32))
for pi, para in enumerate(paras):
    sent = []
    for ri, raw in enumerate(para):
        w, p = split_tok(raw)
        sent.append((w, p))
        if p and (p[-1] in PAUSE) or ri == len(para) - 1:
            spoken = [SPOKEN.get(x, x) for x, _ in sent]
            y = synth(' '.join(spoken))
            # trim the model's own silence at both ends
            env = np.abs(y) > 0.02
            i0 = max(0, int(np.argmax(env)) - int(0.03 * sr))
            i1 = min(len(y), len(y) - int(np.argmax(env[::-1])) + int(0.05 * sr))
            y = y[i0:i1]
            dur = len(y) / sr
            wts = [len(s.replace(' ', '')) + 1.5 for s in spoken]
            acc = 0.0
            for (x, pp), wt in zip(sent, wts):
                s0 = t + dur * acc / sum(wts)
                acc += wt
                words.append({'w': x, 's': round(s0, 3), 'e': round(t + dur * acc / sum(wts), 3), 'p': pp, 'para': pi})
            out.append(y)
            t += dur
            gap = PAUSE.get(p[-1], 0.2) if p else 0.2
            if ri == len(para) - 1:
                gap = SCENE_GAP
            out.append(np.zeros(int(gap * sr), np.float32))
            t += gap
            sent = []

y = np.concatenate(out)
y = y / max(1e-6, np.abs(y).max()) * 0.8
f.pub.mkdir(parents=True, exist_ok=True)
tmp = f.pub / 'voice_scratch_16k.wav'
wf.write(tmp, sr, (y * 32767).astype(np.int16))
import subprocess
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-ac', '1', '-ar', str(SR_OUT), str(f.voice)], check=True)
tmp.unlink()
f.words.write_text(json.dumps(words, ensure_ascii=False, indent=1), encoding='utf-8')
print(f'{len(words)} words, {t:.1f} s -> {f.voice}, {f.words}')
for pi in range(len(paras)):
    ws = [w for w in words if w['para'] == pi]
    print(f'scene {pi + 1}: {ws[0]["s"]:6.1f} - {ws[-1]["e"]:6.1f}  ({len(ws)} words)')
