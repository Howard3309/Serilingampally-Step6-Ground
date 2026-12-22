# Step 7 verification

Open [the comparison viewer](index.html) in a browser. The first pair shows Basement 02. Use the view buttons or the arrow keys and select either image to enlarge it. All 14 pairs were opened and decoded in Chromium. For the self-contained copy, run `node scripts/step7-review.mjs preview/review.html`.

## What passed

- TypeScript completed with no diagnostics. The final test run passed 54 of 54 unit and geometry tests with zero skips. The production build generated 5 static pages. The npm client warned about an unknown environment setting named http-proxy. It did not block compilation.
- The geometry checks compare Step 6 mesh fingerprints for Floors 1–10 and unchanged Ground and basement snapshots. The new structure snapshot includes Floor 11 and the raised terrace. The price entries are samples.
- Playwright checked the selected URLs, live announcements, camera elevation and 15° turn. On Floor 7 it opened each of A1–A4, checked eight pins and the other three alphas, visited a photo and returned. The reported pixel offset is the vector between a raised upholstery point and its floor projection. It changes with orbit in all seven residential camera pairs. Look at the bed edges, kitchen joinery and sofa backs as the camera turns.
- Ground and parking were also checked in a final separate run. Both basements passed the upper-level height and opacity checks. Each exposed 1,298 placed parts across the buffered geometry. The raised first deck shares the same geometry above Basement 02. A ray over bay 01 triggered the lift, opened the parking gallery and returned. Unit tests hit all 42 parking targets on both levels.
- The software renderer passed direct selection of all eleven floors, Full plan, apartment and gallery navigation, the walkthrough and five responsive viewport sizes. The non-reduced motion check exercised interrupted selections and reset. The Ground regression opened all 31 targets and checked orbit, photo return, mobile and both courtyards.
- The new GLB branch was exercised with an injected Three.js model. No authored flat GLB was provided, so its eventual visual fit, decoder performance and draw count remain unverified. The software tier uses the simplified procedural geometry.
- The [east comparison](east-comparison.jpg) shows the original at left. The open east road, existing vehicles and trees are visible on the right. No residual block or block-shaped shadow is visible. Glass retains its original environment reflections. The [north reference](north-comparison.jpg) shows the source and the new model. See the [fixed-camera comparison](crown-comparison.jpg) for the change in floor count.

## Draw calls

1280 × 800, DPR 1, low tier. These are rendered-frame samples. The tower overview recorded 239 calls. All selected views below stayed below the existing 247-call ceiling.

| View | 45° | After turning 15° |
| --- | ---: | ---: |
| Floor 11 | 243 | 243 |
| Floor 7 | 234 | 234 |
| Floor 1 | 183 | 183 |
| A1 | 211 | 212 |
| A2 | 215 | 213 |
| A3 | 214 | 217 |
| A4 | 211 | 211 |
| Ground | 165 | 164 |
| Basement 01 | 125 | 124 |
| Basement 02 | 121 | 121 |

## Production timing

These are individual cold local navigations in headless Chromium with SwiftShader software rendering. The overview and Floor 11 LCP entries were the heading. The camera and gallery may still be loading at that point. App readiness is a separate DOM signal, and is not a measure of the final animation frame. A second browser check was running on the same machine. Expect different results on a hardware GPU and over the public internet.

| Route | Largest contentful paint | App ready | Extra frames over 1.8 s at idle |
| --- | ---: | ---: | ---: |
| Overview | 692 ms | 22,974 ms | 0 |
| Floor 11 | 1,900 ms | 30,735 ms | 0 |
| A2 overhead plan | 1,624 ms | 2,669 ms | 0 |

Next.js reported 1.28 kB for the home route and 104 kB First Load JS. Including dynamically requested JavaScript, the browser measured 619,473 encoded bytes and 1,987,194 decoded bytes across 12 files. The self-contained viewer is 123,120,828 bytes including the gallery, cached orbit frames and video. It is intended for local use.

## Evidence and reproduction

[Browser measurements](browser.json) · [Parking rerun](parking.json) · [Cold starts](metrics.json) · [Command output](verification.txt)

Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build` and `npm run preview:offline`. Set `BROWSER_PATH` to a Chrome or Chromium executable. With the offline preview in place run `npm run test:step7`, `npm run test:plans`, `npm run test:ground`, and `node tests/floor-motion.mjs`. Start the production server and point `SHOWCASE_URL` at its origin with a trailing slash to run `npm run test:metrics`. A copy of Step 6 named `preview/Before.html` is needed only for `node scripts/step7-views.mjs --before`. Run the same command without the flag for the revised view and side-by-side comparisons.

The executed browser checks are listed above. Other inherited scripts, including the full historical camera-score and performance suites, were not rerun. The older QA folders are retained for reference.
