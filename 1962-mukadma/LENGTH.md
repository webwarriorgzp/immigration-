# Length: optional cuts (nothing applied)

The script is 444 words. The scratch voice reads it in 3:01, and YouTube Shorts allow at most 3:00. A human narrator
reading at a documentary pace (130 to 150 words a minute) will take about 3:00 to 3:25.

There are three ways to go:

1. **Keep every word and post it as a regular video.** The film doesn't change.
2. **Light cut, about 35 words (8%).** Gets a human read to roughly 2:45 to 3:05. These lines repeat something, or are
   a claim harder to source than the rest:

| Scene | Now | Cut to | Saves |
|---|---|---|---|
| 3 | ख़ुफ़िया विभाग ने भी यही कहा था। | (drop it) | 6 |
| 4 | बजट हथियारों से ज़्यादा दूसरी चीज़ों पर ख़र्च हुआ, और सैनिकों के पास द्वितीय विश्वयुद्ध वाली राइफ़लें रह गईं। | सैनिकों के पास द्वितीय विश्वयुद्ध वाली राइफ़लें थीं। | 11 |
| 7 | नवंबर में चीनी सेना असम के मैदानों के क़रीब पहुँच गई, और फिर अचानक ख़ुद ही युद्धविराम का एलान कर दिया। | नवंबर में चीनी सेना असम के क़रीब पहुँची, और फिर ख़ुद ही युद्धविराम कर दिया। | 6 |
| 8 | सेना ने हार की जाँच के लिए एक रिपोर्ट बनवाई, Henderson Brooks रिपोर्ट। | हार की जाँच हुई: Henderson Brooks रिपोर्ट। | 7 |
| 9 | हार किसी एक गलती से नहीं, बल्कि पूरी व्यवस्था से हुई थी। | हार किसी एक गलती से नहीं, पूरी व्यवस्था से हुई। | 3 |

   The budget line in scene 4 is also the hardest claim to source (FACTCHECK.md), so cutting it lowers the risk too.

3. **Keep the length but read faster.** Not recommended: Hindi narration above about 160 words a minute stops sounding like a courtroom.

**Keep in any version:**
- every "आरोप ये है" and "उनके मुताबिक़", which keep the Nehru part to facts (your note);
- the other historians' view in scene 10, which keeps it balanced;
- the four options and "कमेंट में अपना फ़ैसला लिखिए".

Once a version is chosen and the real voice is recorded, words.json is rebuilt and every shot follows the new
word times without hand edits. The one exception is a cut that removes a word a shot is pinned to (index in
film.ts): those indices get remapped in the same pass.
