#!/usr/bin/env python3
"""Free, local text-to-VIDEO for ai-history-shorts: real motion, no GPU, no paid service.

Model: ByteDance/AnimateDiff-Lightning 4-step motion adapter (CreativeML OpenRAIL-M) on Lykon/dreamshaper-8,
from Hugging Face. On a 4-core CPU one 16-frame clip at 384x672 takes ~4.5 min and ~10 GB RAM peak,
so run one at a time, in the background. Same venv as generate_local.py.

Usage:
  python generate_video_local.py --shots shots.json [--only 3,7] [--frames 16]
shots.json: "style", optional "negative"; per shot "prompt" (describe the MOTION: running, smoke rising,
flags fluttering, muzzle flash), optional "seed", "dur" and "src" (write to shots/NN.mp4).
Each clip is generated at 8 fps, slowed with motion interpolation to exactly "dur" seconds at 30 fps,
and upscaled to 1080x1890. Optional per-shot "grade": "sepia".
"""
import argparse, json, os, subprocess, tempfile, time, shutil
import torch
from diffusers import AnimateDiffPipeline, MotionAdapter, EulerDiscreteScheduler
from huggingface_hub import hf_hub_download
from safetensors.torch import load_file

ap = argparse.ArgumentParser()
ap.add_argument('--shots', required=True); ap.add_argument('--only', default='')
ap.add_argument('--frames', type=int, default=16); ap.add_argument('--threads', type=int, default=os.cpu_count() or 4)
a = ap.parse_args(); torch.set_num_threads(a.threads)
cfg = json.load(open(a.shots, encoding='utf-8')); base = os.path.dirname(os.path.abspath(a.shots))
only = {int(x) for x in a.only.split(',') if x.strip()}
ad = MotionAdapter().to(torch.float32)
ad.load_state_dict(load_file(hf_hub_download('ByteDance/AnimateDiff-Lightning', 'animatediff_lightning_4step_diffusers.safetensors')))
pipe = AnimateDiffPipeline.from_pretrained('Lykon/dreamshaper-8', motion_adapter=ad, torch_dtype=torch.float32, safety_checker=None)
pipe.scheduler = EulerDiscreteScheduler.from_config(pipe.scheduler.config, timestep_spacing='trailing', beta_schedule='linear')
pipe.vae.enable_slicing()
style = cfg.get('style', '')
neg = cfg.get('negative', '3d render, photo, text, letters, watermark, logo, deformed, extra fingers, blurry')
for i, sh in enumerate(cfg['shots'], 1):
    if (only and i not in only) or not sh.get('prompt'): continue
    out = os.path.join(base, sh['src']); os.makedirs(os.path.dirname(out), exist_ok=True)
    t = time.time(); g = torch.Generator().manual_seed(int(sh.get('seed', 1000 + i)))
    fr = pipe(prompt=f"{style}, {sh['prompt']}", negative_prompt=neg, guidance_scale=1.0, num_inference_steps=4,
              num_frames=a.frames, width=384, height=672, generator=g, decode_chunk_size=2).frames[0]
    tmp = tempfile.mkdtemp(prefix='vid_')
    for k, im in enumerate(fr): im.save(os.path.join(tmp, f'{k:03d}.png'))
    dur = float(sh.get('dur', a.frames / 8)); slow = dur / (a.frames / 8)
    vf = [f'setpts={slow:.4f}*PTS', 'minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:vsbmc=1',
          'scale=1080:1890:flags=lanczos', 'unsharp=5:5:0.6']
    if sh.get('grade') == 'sepia': vf.append('colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', '8', '-i', os.path.join(tmp, '%03d.png'),
                    '-vf', ','.join(vf + ['format=yuv420p']), '-t', f'{dur}', '-c:v', 'libx264', '-crf', '16', out], check=True)
    shutil.rmtree(tmp, ignore_errors=True)
    print(f'shot {i:02d} -> {sh["src"]} ({time.time()-t:.0f}s)', flush=True)
