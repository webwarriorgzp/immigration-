#!/usr/bin/env python3
"""Assemble an AI-history Short: generated clips/stills + voiceover -> finished vertical MP4.

Usage:
  python3 assemble.py --shots shots.json --vo vo.mp3 --out short.mp4 [--font font.ttf] [--vo-offset 0.3] [--grain]

shots.json:
  {"size":[1080,1920], "fps":30,
   "shots":[{"src":"shots/01.mp4","dur":3.2,"move":"push_in","caption":"..."}, ...],
   "title":{"text":"...","sub":"...","from":8.6}}
A still image gets the camera move (push_in, push_out, pan_left, pan_right, hold);
a video clip is cropped to fill the frame, trimmed to dur, or held on its last frame if short.
Sound: a soft drum on every cut, a low drone with wind, a swell under the title, all made in code.
Needs: ffmpeg (with libharfbuzz for Hindi shaping), numpy.
"""
import argparse, json, os, subprocess, tempfile, wave, shutil
import numpy as np

def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

def is_image(p): return os.path.splitext(p)[1].lower() in ('.png', '.jpg', '.jpeg', '.webp')

def text_filter(textfile, font, size, y, color='0xF7E6C8', start=None, end=None, fade=0.4):
    alpha = '1' if start is None else f"if(lt(t,{start}),0,if(lt(t,{start+fade}),(t-{start})/{fade},1))"
    en = '' if start is None else f":enable='gte(t,{start})'"
    return (f"drawtext=fontfile='{font}':textfile='{textfile}':fontsize={size}:fontcolor={color}:"
            f"x=(w-text_w)/2:y={y}:box=1:boxcolor=0x140F12@0.55:boxborderw=24:alpha='{alpha}'{en}")

def make_segment(sh, i, W, H, fps, font, tmp):
    src, dur, move = sh['src'], float(sh['dur']), sh.get('move', 'push_in')
    out = os.path.join(tmp, f'seg{i:03d}.mp4'); vf = []
    if is_image(src):
        z = {'push_in': f'1.0+0.12*t/{dur}', 'push_out': f'1.12-0.12*t/{dur}'}.get(move, '1.12')
        vf.append(f"scale=w='ceil({W}*({z})/2)*2':h='ceil({H}*({z})/2)*2':force_original_aspect_ratio=increase:eval=frame")
        if move == 'pan_left': vf.append(f"crop={W}:{H}:x='(iw-{W})*(1-t/{dur})':y='(ih-{H})/2'")
        elif move == 'pan_right': vf.append(f"crop={W}:{H}:x='(iw-{W})*t/{dur}':y='(ih-{H})/2'")
        else: vf.append(f"crop={W}:{H}")
        inp = ['-loop', '1', '-framerate', str(fps), '-t', f'{dur}', '-i', src]
    else:
        vf += [f"scale={W}:{H}:force_original_aspect_ratio=increase", f"crop={W}:{H}", f"tpad=stop_mode=clone:stop_duration={dur}"]
        inp = ['-i', src]
    if sh.get('caption'):
        tf = os.path.join(tmp, f'cap{i:03d}.txt'); open(tf, 'w', encoding='utf-8').write(sh['caption'])
        vf.append(text_filter(tf, font, 58, f'{int(H*0.76)}'))
    vf += [f'fps={fps}', 'format=yuv420p', 'setsar=1']
    run(['ffmpeg', '-y', *inp, '-vf', ','.join(vf), '-t', f'{dur}', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', out])
    return out

def sound_bed(cuts, total, title_from, path, sr=44100):
    N = int(sr * total); t = np.arange(N) / sr; rng = np.random.default_rng(3)
    env = np.clip(t / 1.5, 0, 1) * np.clip((total - t) / 1.0, 0, 1)
    out = (np.sin(2*np.pi*55*t) + .35*np.sin(2*np.pi*82.4*t) + .5*np.sin(2*np.pi*55.3*t)) * .05 * env
    w = rng.standard_normal(N); k = np.exp(-np.arange(400)/60); k /= k.sum()
    out += np.convolve(w, k, 'same') * (.6 + .4*np.sin(2*np.pi*.13*t)) * .25 * env
    for j, at in enumerate(cuts):
        i = int(at*sr); n = int(.5*sr); tt = np.arange(n)/sr; v = .7 if j == 0 else 1
        f = 48 + 82*np.exp(-tt/.08); s = np.sin(2*np.pi*np.cumsum(f)/sr)*np.exp(-tt/.12)*.5*v
        s += rng.standard_normal(n)*np.exp(-tt/.03)*.12*v; e = min(N, i+n); out[i:e] += s[:e-i]
    if title_from is not None:
        sw = np.clip((t-title_from)/.9, 0, 1) * np.clip((total-t)/.6, 0, 1)
        out += (np.sin(2*np.pi*110*t) + .6*np.sin(2*np.pi*164.8*t) + .4*np.sin(2*np.pi*220*t)) * .035 * sw
    pcm = (np.clip(np.stack([out, out], 1), -1, 1) * 32767).astype(np.int16)
    with wave.open(path, 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(sr); f.writeframes(pcm.tobytes())

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shots', required=True); ap.add_argument('--vo'); ap.add_argument('--out', required=True)
    ap.add_argument('--font', required=True, help='TTF that covers the caption language, e.g. Tiro Devanagari Hindi')
    ap.add_argument('--vo-offset', type=float, default=0.3); ap.add_argument('--grain', action='store_true')
    a = ap.parse_args()
    cfg = json.load(open(a.shots, encoding='utf-8')); W, H = cfg.get('size', [1080, 1920]); fps = cfg.get('fps', 30)
    base = os.path.dirname(os.path.abspath(a.shots)); tmp = tempfile.mkdtemp(prefix='assemble_')
    try:
        segs, cuts, t = [], [], 0.0
        for i, sh in enumerate(cfg['shots']):
            sh = dict(sh); sh['src'] = os.path.join(base, sh['src']) if not os.path.isabs(sh['src']) else sh['src']
            segs.append(make_segment(sh, i, W, H, fps, a.font, tmp)); cuts.append(t); t += float(sh['dur'])
        total = t; lst = os.path.join(tmp, 'list.txt')
        open(lst, 'w').write(''.join(f"file '{s}'\n" for s in segs))
        joined = os.path.join(tmp, 'joined.mp4'); run(['ffmpeg', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', joined])
        vf = []; title = cfg.get('title'); tfrom = None
        if title:
            tfrom = float(title.get('from', total - 1.5))
            tf1 = os.path.join(tmp, 'title.txt'); open(tf1, 'w', encoding='utf-8').write(title['text'])
            vf.append(text_filter(tf1, a.font, 110, f'{int(H*0.83)}', start=tfrom, fade=.6))
            if title.get('sub'):
                tf2 = os.path.join(tmp, 'sub.txt'); open(tf2, 'w', encoding='utf-8').write(title['sub'])
                vf.append(text_filter(tf2, a.font, 46, f'{int(H*0.83)+150}', color='0xF0A86A', start=tfrom+.2, fade=.6))
        if a.grain: vf.append('noise=alls=7:allf=t')
        vf.append('format=yuv420p')
        bed = os.path.join(tmp, 'bed.wav'); sound_bed(cuts, total, tfrom, bed)
        mix = os.path.join(tmp, 'mix.wav')
        if a.vo:
            ms = int(a.vo_offset*1000)
            run(['ffmpeg', '-y', '-i', bed, '-i', a.vo, '-filter_complex',
                 f'[1:a]adelay={ms}|{ms},volume=1.6,aformat=channel_layouts=stereo[v];[0:a][v]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]',
                 '-map', '[a]', '-t', f'{total}', mix])
        else: shutil.copy(bed, mix)
        run(['ffmpeg', '-y', '-i', joined, '-i', mix, '-vf', ','.join(vf), '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
             '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', a.out])
        print(json.dumps({'out': a.out, 'duration': round(total, 2), 'shots': len(segs), 'cuts': [round(c, 2) for c in cuts]}))
    except subprocess.CalledProcessError as e:
        print(e.stderr.decode(errors='replace')[-2000:]); raise
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == '__main__': main()
