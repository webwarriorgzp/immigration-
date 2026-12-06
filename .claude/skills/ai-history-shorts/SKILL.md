---
name: ai-history-shorts
description: Make faceless history Shorts in a painted retro-animation look (rich hand-painted cel style, cinematic light, depth of field) using AI image and image-to-video generators, with Claude as director - script with sources, character bible, locked style prompts, shot list, Hindi or English voiceover, captions, sound, and final MP4 assembly. Use when the user wants a history cartoon/Short that looks like AI-painted animation rather than code-drawn SVG.
---

# AI History Shorts

Claude directs the whole video. Pictures and motion come from AI generators; everything else (research, script, consistency, voice, timing, captions, sound, the final cut) is Claude's job. Work through the steps in order. Each **Stop and wait** ends the turn until the user says yes (skip the stops if the user says "yes for all").

## Rules for every step

- History only: historical figures are fine. Never depict a living person (show them as anonymous silhouettes or not at all).
- Never copy a character, studio style name or logo from an existing show, film or channel. Describe the look with generic words (see the style block), not "in the style of <studio>".
- Real wars and tragedies: stay factual, give both sides' figures where they differ, keep violence implied (smoke, light, silhouettes, aftermath).
- Spending: if a connected tool generates images or video for credits, show the plan and the shot count and get the user's yes before the first paid call. Never retry a paid call that failed on credits.
- Platform rules: follow YouTube's policy on altered or synthetic content. Stylised animation of history normally needs no label; anything that could pass as real footage of a real event does.

## 1. Questions (first reply, then wait)

1. The story: a true event, legend or topic? For a topic, pitch 5 stories with a one-line twist each.
2. Length: 30-60 s Short, or 6-8 min video?
3. Voice: user records it, or TTS (ElevenLabs if connected)?
4. Language of narration and captions?
5. Which generators can the user use? Images: any text-to-image tool with a character/style reference feature. Video: any image-to-video tool. Or a connector in this session.

## 2. Script

- Web-search every name, date, place and number; list sources.
- First line drops us into the strangest moment. Then who we follow, what they want, what goes wrong, the twist. A new question or reveal every 45 s (every 15 s in a Short).
- About 150 words per minute; write numbers as words in the narration language so TTS reads them right.
- 3 titles under 8 words, 3 thumbnail ideas. **Stop and wait.**

## 3. Style and character bible

Lock ONE style block and paste it, word for word, at the start of every image prompt:

> retro hand-painted 2D cel animation still, 1980s–90s animated feature film look, clean confident ink linework, flat cel shading with one shadow tone, expressive stylised faces, soft painted gouache background with atmospheric haze and shallow depth of field, warm cinematic rim light, subtle film grain, rich muted palette with one warm accent, vertical 9:16 composition

Negative prompt (where supported): `3d render, photoreal, glossy plastic, text, letters, watermark, logo, extra fingers, deformed hands, blurry face`.

For each recurring character write a fixed description line (age, face, hair, costume, colours, one signature detail) and generate a **character sheet** first: front, three-quarter and side, plus 3 expressions, on a plain background. Use that sheet as the character/image reference in every later shot (the tool's "character reference", "image prompt" or reference-image feature), keep the description line verbatim and reuse one seed where the tool allows. Make 3-4 location plates the same way. Show the sheet and plates. **Stop and wait.**

## 4. Shot list and prompts

- Shots of 2-5 s. Open on a close-up, never a wide. Change location or angle at least every 20 s.
- For each shot give: number, time, narration line, framing (extreme close-up on the eyes, close-up, medium, wide), the **image prompt** (style block + character line + action + setting + light + lens/framing), and the **motion prompt** for image-to-video: one camera move (slow push in, pan left, tilt up, hold) and one subject action, plus "keep face and costume consistent, no morphing, subtle natural motion".
- Write them into `shots.json` (template: `templates/shots.example.json`) with `src` = `shots/NN.mp4` (or `.png` for a still that gets a camera move), `dur`, `move`, `caption`.
- **Stop and wait.**

## 5. Generate

- With a generation connector: run the shots in small batches after the user's yes, check each result for face/costume drift and broken hands, regenerate only the bad ones.
- **Free, in this session (no GPU, no laptop, no account):** `scripts/generate_local.py` runs an open painted-style model on the CPU (setup lines are at the top of the script; first run downloads ~2.5 GB, then ~50 s per image, so 20 shots take ~20 min in the background). Put `style`, `negative` and each shot's `prompt` and `seed` in shots.json, keep style + prompt under ~70 words (the model reads only 77 tokens, so put the important details first), run `python generate_local.py --shots shots.json`, check a contact sheet, and redo bad shots with `--only 3,7` and a new seed. It makes stills only; motion comes from the assembler's camera moves. Faces drift between shots, so prefer silhouettes, backs, eyes and wide shots for the recurring hero.
- Without either: give the user the prompts as a copy-ready numbered list and the file names to save as (`shots/01.mp4` ...). Ask them to upload the folder when done.
- Clip too short for its line: keep it; the assembler holds the last frame. A still can stand in for any clip; it gets the camera move from `move`.

## 6. Voice, assembly and delivery

1. Voiceover: TTS with timestamps (ElevenLabs `with-timestamps`), or the user's recording. Re-time `dur` in `shots.json` so each cut lands where its line starts.
2. Font for captions: download a TTF that covers the language (Hindi: Tiro Devanagari Hindi from Google Fonts: request `https://fonts.googleapis.com/css2?family=Tiro+Devanagari+Hindi` without a browser user agent to get the `.ttf` link).
3. Run:
   ```
   python3 scripts/assemble.py --shots shots.json --vo vo.mp3 --font font.ttf --out short.mp4 --grain
   ```
   It fills 1080×1920, crops and trims each clip, adds the camera move to stills, burns in captions and the end title, puts a soft drum on every cut, a drone with wind and a title swell under the voice, and writes an upload-ready H.264/AAC MP4.
4. Check 3-4 frames of the result (cuts, captions, title), fix, and hand over the MP4.

## 7. Revenue (after delivery)

Web-search 10 brands that sponsor storytelling or history channels in the user's niche, with a link to one sponsored video each (say so when a link could not be verified; never invent one). Write a 4-line pitch per brand: their last campaign, the channel and its views ([numbers]), the rate for a 30 s animated segment ([my price]), an offer of a 10 s sample. Then list the YouTube Partner Program income streams (Shorts ad share, memberships, Super Thanks, Shopping affiliate) with current eligibility from YouTube's own help pages.
