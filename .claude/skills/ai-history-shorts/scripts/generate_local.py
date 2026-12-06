#!/usr/bin/env python3
"""Free, local image generation for ai-history-shorts (no GPU, no paid service).

Model: Lykon/dreamshaper-8 (CreativeML OpenRAIL-M) + latent-consistency/lcm-lora-sdv1-5 (OpenRAIL++),
downloaded from Hugging Face on first run (~2.5 GB). About 50 s per image on a 4-core CPU.

One-time setup in a session (cloud sandboxes are fresh each time):
  python3 -m venv sdenv && . sdenv/bin/activate
  pip install torch --index-url https://download.pytorch.org/whl/cpu
  pip install diffusers transformers accelerate peft safetensors

Usage:
  python generate_local.py --shots shots.json [--only 3,7] [--steps 6]
shots.json needs "style", optional "negative", and per shot "prompt" (+ optional "seed").
Keep style + prompt under ~70 words in total: the model reads only 77 tokens.
Writes each shot's image to its "src" path (PNG), upscaled to 1080 px wide.
"""
import argparse, json, os, time
import torch
from PIL import Image, ImageFilter
from diffusers import StableDiffusionPipeline, LCMScheduler

ap = argparse.ArgumentParser()
ap.add_argument('--shots', required=True); ap.add_argument('--only', default='')
ap.add_argument('--steps', type=int, default=6); ap.add_argument('--threads', type=int, default=os.cpu_count() or 4)
a = ap.parse_args()
torch.set_num_threads(a.threads)
cfg = json.load(open(a.shots, encoding='utf-8')); base = os.path.dirname(os.path.abspath(a.shots))
only = {int(x) for x in a.only.split(',') if x.strip()}
pipe = StableDiffusionPipeline.from_pretrained('Lykon/dreamshaper-8', torch_dtype=torch.float32, safety_checker=None, requires_safety_checker=False)
pipe.scheduler = LCMScheduler.from_config(pipe.scheduler.config)
pipe.load_lora_weights('latent-consistency/lcm-lora-sdv1-5'); pipe.fuse_lora()
style, neg = cfg.get('style', ''), cfg.get('negative', '3d render, photo, text, letters, watermark, logo, deformed, extra fingers, blurry')
for i, sh in enumerate(cfg['shots'], 1):
    if only and i not in only: continue
    if not sh.get('prompt'): continue
    out = os.path.join(base, sh['src']); os.makedirs(os.path.dirname(out), exist_ok=True)
    t = time.time(); g = torch.Generator().manual_seed(int(sh.get('seed', 1000 + i)))
    im = pipe(f"{style}, {sh['prompt']}", negative_prompt=neg, num_inference_steps=a.steps, guidance_scale=1.5,
              width=512, height=896, generator=g).images[0]
    im = im.resize((1080, 1890), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=2))
    im.save(out); print(f'shot {i:02d} -> {sh["src"]} ({time.time()-t:.0f}s)', flush=True)
