# The soldier who fought for 29 more years

A 74-second vertical cartoon short, built entirely in code.

- **Characters** (`src/paint`): every actor is an ink-and-paint illustration drawn on a canvas each frame, together with a matching surface-normal map, so scene lights wrap around them.
- **World** (`src/world`): three.js sets with scanned CC0 plants, bark, sand, wood and props from [Poly Haven](https://polyhaven.com), procedural palms, sea, fire, rain and a painted sky, plus a film-style post pass (ink lines, haze, sun shafts, depth of field, bloom, grade).
- **Film** (`src/film`): one builder per scene. All motion is a pure function of time, so any frame can be rendered on any machine.
- **Sound** (`work/sfx.py`): all effects and ambience are synthesised.

## Render
On GitHub: **Actions → render → Run workflow**. The film is split across up to 20 machines and joined into one MP4 (artifact `onoda-video`).

On a computer: `npm ci && node tools/fetch_assets.mjs && npx remotion render src/index.ts Onoda out/onoda.mp4 --gl=angle`

Quick look at one scene: `node dev/shot.mjs film 540 960 out/dev/hook.jpg "s=hook&scale=0.5" 1.2,5.8`
