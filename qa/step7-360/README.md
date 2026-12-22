# Step 7 · 45° views and orbit

Type checking, all 57 unit tests and the production build passed. See [the command output](verification.txt).

Open [the visual review](index.html) locally after extracting the project. The screenshots come from Chromium. The apartment plans are from the standalone viewer after image decoding. The equivalent views on every floor reuse the same four files.

## Interaction checks

- Selected residential floors 1 through 11 in the standalone viewer. Verified four 4096 px images at each level and the matching URL and status. Checked the 1440 px mobile sources at a width of 390 CSS pixels.
- Hovered over each image. Clicked A1, A2, A3 and A4, verified the matching plan and eight markers, opened a room photo and returned. Checked the number keys and the area badges. The old model links still support their spatial pins.
- Checked 24 consecutive 15° camera steps on Floor 7 and 24 in the reverse direction on Ground. Recorded quarter-turns from the same starting position in WebGL and without WebGL. See [the WebGL check](webgl.txt) and [the fallback run](orb360c.txt). Both modes switch to the project's 3D models away from the original camera position.
- Verified all 31 Ground hit regions and all directory links, including the rear service area. Tested night mode and zoom over a room. See [the pointer checks](gmt360.txt).
- Checked both parking decks, including the lift of the upper levels, the parking photo and the return action. The layout is unchanged.

## Low-tier WebGL samples

| View | Opening | After 15° |
| --- | ---: | ---: |
| Floor 11 | 227 | 243 |
| Floor 7 | 218 | 234 |
| Floor 1 | 165 | 181 |
| Ground | 207 | 204 |
| Basement 01 | 125 | 124 |
| Basement 02 | 121 | 121 |

These are renderer draw calls at 1280 × 800, excluding the browser's image compositing. All sampled states remained below the 247-call threshold. The [browser report](browser.json) includes camera angles and floor offsets. See the [live interaction log](runlive.txt) for the four focused model checks.

## Run again

Use Node.js and Chromium. Set BROWSER_PATH to the Chromium executable. From the project root run the following commands.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run preview:offline
npm run test:orbit
LIVE=1 npm run test:orbit
npm run test:step7
npm run test:plans
npm run test:ground
node tests/ground-motion.mjs
```

The original release evidence remains under `qa/step7`. Additional mobile, gallery, hover, ground and full-plan samples are in `additional`. The current orbit traces and opening views are in this directory.
