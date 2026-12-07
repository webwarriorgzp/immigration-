# ShopifyDeveloperPro: realistic 30 s promo, shot prompts

These are for text-to-video models (Kling, Veo, Seedance, Hailuo, Wan) in Open-Generative-AI, HeyGen or any other tool.
Make 5 clips of 6 seconds each at 16:9 and 1080p. Then put them on the timeline in order and add the text overlays in an editor (the HyperFrames project in this folder can do that).

**Tips**
- AI models scramble text. That is why every prompt says "no readable text". All text (headlines, numbers) goes on as an overlay afterwards.
- Keep the founder's description identical in every shot so the character stays consistent. Better still, generate a still image of her first and use it as the reference/first frame (image-to-video).
- If a clip turns out bad, change the seed or one word and make it again. Do not rewrite the whole prompt.

---

## Character (paste this in every shot that has her)
`a woman in her late 20s, South Asian, shoulder-length dark wavy hair, wearing a mustard yellow knit sweater, small gold hoop earrings`

---

## Shot 1 (0-6 s): the problem
**Overlay:** "Shoppers don't wait."

```
Cinematic realistic footage, night, a small home studio office lit by a desk lamp and laptop glow.
[CHARACTER] sits at a wooden desk staring at her laptop, frustrated, rubbing her forehead.
Behind her, shelves stacked with unsold skincare product boxes and amber glass bottles.
The laptop screen shows a website stuck loading, softly out of focus, no readable text.
Slow push-in from medium shot to close-up. Moody warm tungsten light, shallow depth of field,
35mm lens, film grain, photorealistic, 4K.
```
**Negative:** text, watermark, logo, distorted hands, extra fingers, cartoon, CGI look

## Shot 2 (6-12 s): the team
**Overlay:** "We build Shopify stores that actually sell."

```
Cinematic realistic footage, a bright modern design agency office with large windows and natural daylight.
Three diverse designers and developers gather around a large monitor, pointing and discussing a clean,
minimal e-commerce store design, colourful product photos on screen, no readable text.
Sticky notes and sketches on a glass wall behind them, plants, laptops.
Smooth slow dolly move left to right. Fresh, optimistic mood, soft green accents in the decor,
shallow depth of field, photorealistic, 4K.
```

## Shot 3 (12-18 s): the shopper buys
**Overlay:** "+38% conversion"

```
Cinematic realistic close-up, a young woman's hands holding a smartphone in a cozy cafe, morning light.
She scrolls a sleek skincare online store with large product photos, taps a button,
a green checkmark success animation appears on screen, no readable text.
She smiles slightly. Macro detail, shallow depth of field, soft bokeh background,
natural colours, smooth handheld feel, photorealistic, 4K.
```

## Shot 4 (18-24 s): orders pour in
**Overlay:** "$40M+ client revenue powered"

```
Cinematic realistic footage, a busy small-business fulfilment room, daylight.
Hands quickly pack skincare bottles into branded kraft boxes with tissue paper,
seal them with tape and stack them onto a growing pile of parcels ready to ship.
Fast-paced energetic montage feeling, slight camera movement, shallow depth of field,
warm natural tones, photorealistic, 4K, no readable text, no logos.
```

## Shot 5 (24-30 s): the result
**Overlay:** logo + "Book a call" + hello@shopifydeveloperpro.com (the HyperFrames end card)

```
Cinematic realistic footage, the same small home studio office in bright morning sunlight.
[CHARACTER] sits at the wooden desk, smiling happily at her laptop as her phone on the desk
lights up with notifications again and again. The shelves behind her are now nearly empty.
She leans back and laughs with relief. Slow pull-back from close-up to medium shot.
Warm golden light, shallow depth of field, 35mm lens, photorealistic, 4K, no readable text.
```

---

## Steps in Open-Generative-AI
1. Install the desktop app (Releases page), then paste your Muapi.ai API key in Settings.
2. Open Video Studio, choose Text-to-Video, then a model (for realistic people: Kling, Veo or Seedance).
3. Set Aspect 16:9, Duration 5-6 s, Resolution 1080p.
4. Paste each shot's prompt and generate.
5. Download all 5 clips, name them `shot1.mp4` ... `shot5.mp4`, and send them to me. I will add the text, sound effects and end card in HyperFrames and assemble the 30 s video.
