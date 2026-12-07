# SPEC: ShopifyDeveloperPro, 30 s promo

GOAL:    a store owner remembers "these people build Shopify stores that actually sell, with real numbers to show it" and books a call.
OUTPUT:  HyperFrames, 1920 x 1080, 30 fps
TIME:    30 s x 30 = 900 frames. No music bed (no music source available: ElevenLabs Music API needs a paid plan, HeyGen not signed in); sound effects on visible actions only.
LOOK:    the site's own system. Ground #07090d (the brand's dark), a second world on the brand lime #9be15d with ink #0b1205, a third on teal #2dd4bf.
         Accent lime is used only on the number that proves the line.
         Display: Space Grotesk 700 (site font, shipped in assets/fonts), headline 140 px, -3% tracking; hero numbers 300-420 px.
         Body: Inter 400/700, 34-56 px, muted #8b96a8.
         No glow, no particles, no grain. Flat colour fields, hard edges, 18-60 px radii taken from the site.
OBJECTS: a browser window (title bar with three dots, URL field, loading bar) for the hook; an SVG ring gauge for the Lighthouse score;
         the SP brand mark (rounded square, lime to teal gradient, from css/style.css); a cursor arrow for the CTA click.
MOTION:  arrivals expo.out / power4.out 0.5-0.9 s; camera and colour floods power2.inOut 0.4-0.65 s; exits power3.in, 40-50% of the arrival;
         words 70-90 ms apart; counters run 1.0-1.4 s on expo.out; logo spring elastic.out(1, 0.6).
SHOTS:   f0-135   (0-4.5 s)   Hook: browser loading bar crawls and stalls at 68%. "Shoppers don't wait." then "They leave." The bar's fill turns lime and floods the frame.
         f135-255 (4.5-8.5 s) Reveal on lime: "We build Shopify stores / that actually sell." words go grey to ink; a bar underlines "sell." Whip out left.
         f255-375 (8.5-12.5 s) Aurora Skin: "+38%" counts up, giant, lime on dark; "conversion"; "1.2s LCP" lands at right.
         f375-495 (12.5-16.5 s) Trailmark: teal iris opens. "Magento" is struck and rolls to "Shopify Plus"; "2.4x revenue", "0 SEO loss".
         f495-615 (16.5-20.5 s) Loom & Lumen: the ring draws to 98 Lighthouse; "+52% AOV".
         f615-750 (20.5-25 s) Payoff: "From kickoff to launch" with Discover / Design / Build / Launch rolling like a slot; lime flood; "$40M+" counts up with
                               "client revenue powered", then "120+ stores launched". Riser into impact on the flood.
         f750-900 (25-30 s)  End card: SP mark springs in, wordmark wipes in, "Book a call" button and email; the cursor clicks the button. Hold 2 s.
BANNED:  dark void with small floating things; glow, neon, particles; purple/blue gradients; glass cards; everything fading and sliding up;
         three cards in a row; KPI grid; logo docked in a corner; titles drifting after they land.
QA:      t=0 (thumbnail not empty), 2.0, 3.2, 4.3, 6.5, 10.6, 14.8, 18.8, 21.6, 23.6, 28.5.

All copy and numbers are verbatim from index.html of the site in this repo.
