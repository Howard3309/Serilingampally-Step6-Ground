# Serilingampally · Step 7 verification

[Latest QA and screenshots](step7/README.md) · [East road](step7/east-comparison.jpg) · [North elevation](step7/north-comparison.jpg) · [Basement 02](step7/basement-2-45.jpg)

The following section records the previous releases.

# Serilingampally · Step 6 verification

[Exterior](ground6/live-exterior.jpg) · [Ground](ground6/live-ground.jpg) · [Hover](ground6/live-hover.jpg) · [Full plan](ground6/live-overhead.jpg) · [Reception](ground6/live-reception.jpg) · [Phone](ground6/live-phone.jpg) · [Space list](ground6/live-phone-list.jpg) · [Night](ground6/cached-night.jpg)

[Stilt PDF](../incoming/drawings/common.pdf) · [Basement PDF](../incoming/drawings/basement.pdf) · [4K presentation](Serilingampally-Ground-4K.png) · [Assumptions and unresolved details](../ASSUMPTIONS.md)

| Check | Result |
| --- | --- |
| Compilation | TypeScript completed without diagnostics. Next.js 15.5.31 production build passed with five static pages generated. |
| Unit and geometry tests | 47 passed, zero failed. Checks cover the drawing boundaries, room hit regions, openings, basement registration, gallery links, tower movement and the earlier upper-level geometry snapshot. |
| Live WebGL | Chromium verified the lift and fade for ten upper levels plus terrace. Ground selection, photo return, orbit by dragging across the plan, both courtyards, phone layout, the full plan and the original drawing passed. |
| Rendering | At 1440 × 920 in the low setting, Chromium reported 244 overview calls and 197 Ground calls. The previous recorded overview was 247. These counts are viewport specific. |
| Fallback | The standalone HTML opened without WebGL. All 31 directory choices opened an image. A separate test with motion enabled found a reachable screen point in every projected area, tested wheel zoom, night mode and opened the service and dining selections. |
| Media | Verified the 15 assigned common galleries, both parking selections, the 28-view combined gallery, browser Back and video playback. Original photos are retained. |
| Residential regression | All ten residential floor selections and the four apartment transitions passed. The live check visited Floor 7, A3, a room image and the return sequence. The two baseline basement records, upper-floor geometry and terrace stayed unchanged. |

See the recorded [test results](ground6/checks.txt). For repeat tests run `npm run preview:offline`, then `npm run test:ground`, `node tests/ground-motion.mjs` and `npm run test:plans` with BROWSER_PATH set to Chromium. Set LIVE=1 for the WebGL Ground check. Set SHOWCASE_URL to a running production server to test the deployed bundle. Earlier review images below document previous milestones.

# Serilingampally · Step 5 verification

[Combined floor at 4K](Serilingampally-Typical-Floor-4K.png) · [Original typical drawing](../incoming/drawings/full.pdf) · [Assumptions](../ASSUMPTIONS.md) · [Run logs](step5-results.txt)

| Check | Evidence |
| --- | --- |
| Project build | TypeScript and Next.js production build passed. All 43 tests passed, including existing geometry and material snapshots. |
| Drawing alignment | Four measured footprint rectangles meet the model positions. Projection tests hit the corresponding flat on all ten levels at four screen sizes. Each apartment keeps its eight views. The stair landings and lift footprints clear all four apartments. |
| Live WebGL | [Floor 7 in the tower](residential-live.jpg). Verified the selected level stays opaque, all other residential levels fade to 15%, and floors above it lift by 13 m plus 1.8 m for each successive level. |
| First click | [Floating floor](Floating-floor.jpg) · [Hover over A4](Floating-hover.jpg) · [A4 detail](Individual-A4.jpg). The browser test sampled intermediate animation frames with motion enabled, then clicked an apartment, returned and interrupted a floor change. |
| Full plan | [Straight overhead](Furnished-floor.jpg). Checked all four flat clicks in both modes, the overhead magnifier, the four render galleries and return paths. |
| Responsive | [Phone cutaway](Floating-390.jpg) · [Phone plan](Flats-390.jpg) · [Landscape](Flats-460.jpg) · [Tablet](Flats-768.jpg). The no-WebGL test covered 1280 × 800, 900 × 630, 768 × 1024, 460 × 360, 390 × 844 and 320 × 568. |
| Source preservation | Compared all original files in architecture, data/flats, incoming, public/flats, public/maps and public/orbit against Step 4. The detailed flat viewer, photo viewer and shared space components are unchanged. |

To repeat the checks with Chromium, run the following from the project root. Set BROWSER_PATH to the local Chrome or Chromium executable. For the last command, run the production site separately with npm start and set SHOWCASE_URL to its local URL.

```sh
npm run typecheck
npm test
npm run build
npm run preview:offline
npm run test:plans
node tests/floor-motion.mjs
node tests/cached.mjs
node tests/plans-live.mjs
```

The previous release notes follow for reference. The Step 5 screenshots above take precedence for floor selection.

# Serilingampally · Step 4 verification

The [command results](step4-results.txt) cover the finished site, the offline viewer and its media. The [source notes](../ASSUMPTIONS.md) explain the representative views.

| Check | Result |
| --- | --- |
| TypeScript and production build | Passed with Next.js 15.5.31. The root route reports 104 kB of first-load JavaScript. The video and images load separately on the site. |
| Unit and integration tests | 39 passed. Floor and terrace fixtures, navigation, registrations and the 28-image gallery passed. |
| First selection | Each of ten residential levels showed four furnished plans. A1–A4 each opened eight room pins. Ground opened a selectable overhead picture. |
| Responsive layout | The viewer checked the positions of the flat pictures, captions, overhead plan and controls for clipping and overlap at 1280 × 800, 900 × 630, 768 × 1024, 460 × 360, 390 × 844 and 320 × 568. |
| WebGL | The production viewer opened both plan types, the drawing, the kitchen, an east courtyard and a flat photo. Both 3D switches returned to the corresponding plans. |
| Ground image coverage | [Room captures](spaces/) include all 15 Ground locations with direct camera views and the shared parking view. Both basement drawings opened. |
| Offline | The single HTML file opened the plans and room views without a server. The walkthrough played, and the photo strip responded to keyboard navigation and Back. |

## Screenshots

| Device | Residential | Ground |
| --- | --- | --- |
| Desktop | [Four flats](Furnished-floor.jpg) | [Site and spaces](Furnished-ground.jpg) |
| WebGL | [Floor 7](residential-live.jpg) | [Ground](ground-live.jpg) |
| Phone | [Four flats](Flats-390.jpg) | [Ground](Ground-390.jpg) |
| Small phone | [Four flats](Flats-320.jpg) | [Ground](Ground-320.jpg) |
| Landscape | [Four flats](Flats-460.jpg) | [Ground](Ground-460.jpg) |
| Tablet | [Four flats](Flats-768.jpg) | [Ground](Ground-768.jpg) |

[45-degree gallery](Ground-gallery.jpg) · [Kitchen](Kitchen.png) · [Indoor games](spaces/indoor-games.jpg) · [Co-working](spaces/co-working.jpg) · [Lift lobby](spaces/lift-lobby.jpg) · [East courtyard](spaces/tot-lot-01.jpg) · [West courtyard](spaces/tot-lot-02.jpg)

## Repeat the Step 4 checks

With Node 24 and Chromium available, set BROWSER_PATH to the browser executable. From the project root, run the following commands.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run preview:offline
npm run test:plans
node tests/cached.mjs
npm start -- -H 127.0.0.1 -p 3100
```

With the production server running, use another terminal in the same directory.

```sh
node tests/plans-live.mjs
node --import tsx tests/common-images.mjs
```

The following Step 3 results are historical. The older placeholder, cutaway and performance screenshots document the supplied project.

# Serilingampally • Step 3 QA

## Verification

The production build used Next.js 15.5.31, Node 24.24.0 and npm 11.21.3. [Command output](checks.txt) includes the test results and URL and live-region checks. The [assumptions register](../ASSUMPTIONS.md) covers the drawing limitations.

| Check | Observed result |
| --- | --- |
| TypeScript | `tsc --noEmit` exited 0 |
| Unit and geometry | 35 passed, 0 failed, 0 skipped |
| Production build | Compiled, types checked, 5 of 5 static pages generated |
| Structure | Ran the same 11-group fixture on Step 1.2 and on this build. Child counts, instanced vertices and millimetre bounds agree. Terrace datum 38.41 m. Lower groups use a separate snapshot. |
| Inventory | Matched 40 sample prices, statuses and mock flags to the original source. Shared area records agree with both PDFs. |
| Assets | Six plans or drawings and 41 render images. Second import left 376 derivatives and 11 JSON files byte-identical. No generic photo titles. |
| Motion | All residential selections matched the original lift, group position, opacity and material fixture. Ground now raises the upper floors. Esc restored the Step 1.2 values on Ground and all ten residential selections in Chromium. See [restoration data](restore.json). |
| Site | Clearance test passed. No moves. Site opacity returns after parking selection. |
| Interactive browser | Original orbit, day/night, raycast, hover, floor swap, terrace, touch, reset and material checks passed. Browser Back, Esc, visible controls, direct links and extra query flags were exercised. |
| Ground | Hover tooltip, selection, room gallery, photo stepping, plan, missing render and return path. The browser checks directory header separation. |
| Basements | Both cuts and drawings opened and closed. Each capture checks that the site disappeared, parking had full opacity and the rendered centre had visible contrast. |
| Mobile | 390 × 844 plan, room sheet drag, swipe, pinch and wheel zoom, Ground, interactive drawing and five-image banquet gallery. All eight A2 pins met 44 × 44 CSS pixels and hit tests on portrait and compact landscape. |
| Dev editor | In a disposable copy, dragged a dot, copied JSON and verified the saved file against clipboard data for A4 and Ground. The delivered positions remain untouched. |
| Offline | The HTML decoded local plans and photos. With WebGL disabled it also opened the banquet deep link, parking sheet and residential plan. |

## Performance

Chromium 158.0.8127.0 used SwiftShader through ANGLE on the low tier. These are local software-rendered samples. Hardware frame rate and public-network load time remain unmeasured.

| Production navigation, 1280 × 800 at DPR 1 | LCP | Component readiness | Last GL draw count | Idle frames over 1.8 s |
| --- | ---: | ---: | ---: | ---: |
| Overview | 444 ms | 8,508 ms | 247 | 0 |
| Floor 1, A2 direct plan | 836 ms | 1,030 ms | 1 | 0 |

The overview LCP element was the title. The WebGL canvas itself does not contribute to LCP. Readiness records the viewer’s ready flag. The plan LCP element was the 1280 px AVIF. Both are fresh page navigations in separate contexts on localhost with no simulated throttling. LCP stops at user input, so the plan URL was opened directly. The last frame counter records a rendered frame, independent of the idle-frame count. [Raw load data](metrics.json) · [Overview capture](load-overview.png) · [Plan capture](load-plan.png)

The framework reported **104 kB** first-load JS for the root route, including 103 kB shared. Each measured navigation loaded **599,500 encoded JS bytes** over 12 files, **1,928,910 decoded bytes**, including the dynamic viewer. The offline HTML embeds image data and is excluded from this measure.

## Paired low-tier orbit

Both offline builds ran on the same Chromium executable at 640 × 400, with eight warm-up frames per build. The original performance script checks resting and moving draws and active frame rate independently. Draw calls fell **284 → 247** both at rest and during orbit, a 13.0% reduction. The medium-tier interaction run recorded 290 resting calls.

The short 18-frame comparison recorded 2.021 → 1.770 fps, down 12.4%, exceeding the 10% frame-rate tolerance. The 60-frame repeat ran after the other browser jobs had stopped. It recorded 1.903 → 2.007 fps (+5.5%). This run passed. Both runs are included in the log. A hardware check is still advisable before release.

## Elevations and screenshots

[Reference, Step 1.2 and Step 3](North-comparison.jpg) · [Original capture](North-before.webp) · [Updated capture](North-after.webp) · [Reference](../public/reference/NORTH.webp)

The same comparison tool and camera measured all six views. In the NORTH view, the left and right edge scores were 78.3 → 78.2 and 81.1 → 81.1. The core was 56.4 → 55.8. The former Stilt and canopy region moved from 65.7 to 62.0 as the new enclosed Ground replaced the old base. The site and road changed from 59.8 to 60.0. These are edge scores out of 100 and include effects of shadows, vegetation and visibility. See the full [before](before.csv) and [after](after.csv) tables.

| Path | Screenshots |
| --- | --- |
| Tower and Ground | [Overview](overview.png) · [Ground cutaway](Ground.png) · [Common drawing](Ground-map.png) |
| Ground zones | [Reception](Reception.png) · [Viewer](Reception-photo.png) · [Kitchen placeholder](Pending.png) |
| Parking | [Basement 01](basement.png) · [01 sheet](basement-plan.png) · [Basement 02](basement-2.png) · [02 sheet](basement-2-plan.png) |
| Floor 1 | [Level](exterior-1.png) · [A2](A2-plan.png) · [Photo 2](A2-photo-2.png) |
| Floor 2 | [Level](exterior-2.png) · [A1](A1-plan.png) |
| Floor 7 | [Level](exterior-7.png) · [A3](A3-plan.png) · [Photo 3](A3-photo-3.png) |
| Floor 10 | [Level](exterior-10.png) · [A4](A4-plan.png) · [Photo 8](A4-photo-8.png) |
| Compact | [Portrait plan](mobile-plan.png) · [Rooms](mobile-rooms.png) · [Photo viewer](mobile-photo.png) · [Landscape](landscape-compact.png) |
| Ground on mobile | [Directory](mobile-ground.png) · [Drawing](mobile-ground-map.png) · [Banquet hall](mobile-banquet.png) |
