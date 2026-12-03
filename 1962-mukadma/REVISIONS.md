# REVISIONS: 1962: मुक़दमा

Renders: half size (540x960), quality 0. This cloud machine has no GPU, so frames are drawn with software WebGL
(about 0.8 s a frame at half size; full size with motion blur would take hours per pass). Measure at full size once
it's on a machine with a GPU.

| Round | Gap | Fix | Before → after | Look | Motion | Pace | Captions | Sound | Story |
|---|---|---|---|---|---|---|---|---|---|
| 0 | first build | all 10 scenes, 28 shots, locked to the scratch voice's word times | – | 5 | 5 | 6 | 6 | 2 | 7 |
| 1 | map and chess lamps blown out to white; three-dock wide only fit one dock; the knot hid the four choices; the "आगे बढ़ो" close-up cropped; the choice cards unlit | lamps 140→22 and 70→9; dock wides pulled back from 7 m to 13-15 m; threads cleared before the choices; 6c fov 30→40-52 and a smaller label; cards emissive | seen on stills at 12.8, 36, 44, 54, 58, 109, 122, 132, 150, 179.5 s | 6 | 5 | 6 | 6 | 2 | 7 |
| 2 | first full render (v1) seen in motion: 4d's low camera flew into the chess pieces (8 s of near-black frames); the choice cards' text stretched sideways and "सिस्टम" ran off its card, card D hidden by the dock posts; the ward light blew out the phone and pillow | 4d camera moved outside the board and up, looking down across the pawns; cards keep the text's own proportions on a fixed backing and sit 0.45 m higher; ward light 16→6 | v1 contact sheet every 4 s; stills at 64.7, 67.7, 70.7, 84, 87.7, 180.7 s | 7 | 6 | 6 | 6 | 3 | 7 |
| 3 | the valley section was 11 m wide, so in a portrait frame the ridges and the red pins never showed on "और चीनी ऊपर" (and pin 0 showed from the start); its labels and the map's date labels unreadable from 9-11 m, the red flags covering "20 अक्टूबर 1962"; a faint rectangle around every label | valley rebuilt narrow and tall (5.2 m wide, 6.5 m high), reframed so the floor sits above the captions, red pins high on the ridges; pin-visibility bug fixed; date labels twice the size and floated above the flags, ceasefire glow down, Assam label off the edge and the captions; labels get an alpha-cut normal material so the ink pass outlines only the letters | stills at 94.4, 99.9, 102.1, 106, 111.5, 122, 127.7 s | 7 | 6 | 6 | 7 | 3 | 8 |
| 4 | the hook's second shot (6-10 s) near black with nothing to read; the witness's name "ब्रिगेडियर जे.पी. दलवी" and "HIMALAYAN BLUNDER" both cut off at the frame edges | "60 साल बाद भी" appears on "60", anchored in the court 6 m ahead of the lens; docks 0.12→0.3; the name and the title set on two lines and sized to the portrait frame | stills at 6.8, 8, 9.5, 23.1, 27.4, 28.9 s | 7 | 6 | 6 | 7 | 3 | 8 |
| 5 | scene 8-9: the report's name ran out of frame; "TOP SECRET" too big for its own box and on screen only 0.8 s before the camera left; the desk lamp blew out half the file; the safe sat in black; "पूरी व्यवस्था" ran off the frame | report shots pulled back; stamp text fitted to its box, stamp on "आज" and the lock on "सार्वजनिक" (about 1.6 s held); lamp 9→6; a low warm fill on the safe; "पूरी व्यवस्था" on two lines, closer to the knot | stills at 138.9, 141.8, 142.8, 144.8, 163.8 s | 7 | 6 | 6 | 7 | 3 | 8 |
| 6 | v2 sheet: the "भारत" map label sat on the captions in scenes 3 and 7; "चीन" read as a speck; in the valley "चीनी सेना · ऊपर" was up before any red pin, so it named an empty slope | "भारत" moved up into the green, left of centre; "चीन" 0.5→0.8; the valley labels fade in with their own pins (river name always, Indian label with the blue, Chinese with the red) | stills at 32, 36, 124, 95.7, 100, 102 s | 7 | 6 | 6 | 7 | 3 | 8 |
| 7 | v2 in motion (22 to 27 s): the camera pushed in on Dalvi while his name stayed put, so "ब्रिगेडियर" slid off the top by 24 s | the push tilts up as it closes (look target 4.0→4.45 m) and the name sits 0.2 m lower | stills at 22.8, 24.9, 26.4 s: both lines in frame throughout | 7 | 6 | 6 | 7 | 3 | 8 |
| 8 | v2 in motion (164 to 173 s): the knot and its three threads hung across the frame for the whole of the other historians' view, so it looked like "the system" was still the answer while the film gave the other side | the knot loosens and the threads draw back on "दूसरी तरफ़ कई इतिहासकार कहते हैं" (gone by "कहते"), leaving the empty court and the lit chair | stills at 165.1, 166.7, 167.7, 169.7 s | 7 | 6 | 6 | 7 | 3 | 8 |
| 9 | the hook (0 to 6 s): "1962" was small in a black frame, and the unlit "मेनन" plate peeked out just under the captions | the plates are hidden in the opening shot only; "1962" 1.3→1.8 m, "युद्ध हार गया" 0.55→0.72 | stills at 0.3, 2, 3.7, 5.5 s | 7 | 6 | 6 | 7 | 3 | 8 |

Scores are Claude's, by eye, with no reference to compare against yet. Sound was 2 (a robotic scratch voice, nothing else); 3 from round 2, with the placeholder score (temp_score.py: drone, pulse, hits, the radio and the phone) ducked under the voice.

## For you to judge
- **Length:** the scratch voice runs 3:01 at about 143 words a minute. YouTube Shorts allow up to 3:00, and a human
  narrator at a documentary pace will take about 3:00 to 3:25. Either trim the script (LENGTH.md has an optional cut of about 35 words, not applied), or post it as a regular video.
- **The voice:** your own recording (recommended, free), or ElevenLabs Hindi (multilingual v2, about 450 to 650
  credits). Nothing has been spent.
- **Music and effects:** none yet. ElevenLabs music costs about 1,000 credits a minute, or bring a track you have the rights to.
- **Facts to check before posting** (see FACTCHECK.md).
