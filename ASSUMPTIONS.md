# Assumptions and open questions

## Step 7 · 45° render views and orbit

- Each supplied image covers a single angle. Cropping removes the neutral surround. The original room contents remain within each cutout, with uniform scaling to the corresponding Step 7 plate. The shared central passage, lifts and stairs continue to use the project model.
- The capture direction is held at full opacity within 0.4° and blends to 3D over the next few degrees. Beyond 7° the original 3D geometry supplies the unseen sides. Small differences in furniture detail, lighting and perspective are visible between the rendered images and the interactive model.
- Ground uses the supplied northwest design view. The clickable regions are traced on this specific image. They are approximate along occluded edges. The stilt drawing and existing measured space targets remain authoritative in the model and the full plan. No drawing coordinates, areas or gallery content changed.
- The four external PNG masters stay in the previous render package. The project includes the browser-ready 4K and mobile derivatives and the existing Ground master. The new files have separate names so the original Step 7 package remains available.

## Step 7 decisions and open questions

- The instruction to repeat the typical plan for 1–11 takes precedence over the printed “2nd to 11th” range. Floor 1 uses the same four areas. Prices and availability remain mock data. The terrace datum is 41.62 m. The old tenth-floor slice stays intact, with the final planted screen and crown at the new top. The north reference predates this storey change and includes the removed neighbour.
- All four flats use procedural geometry because no apartment GLBs were included. The existing PDF register gives the outer plates and common core. Interior partitions and openings are local traces from the typical drawing. The supplied furnished views guide fixtures and props. Section heights, colours, props, cut glazing, contact shading, planting and door gaps are visual approximations. This is a presentation model. Use the issued drawings for dimensions.
- Ground keeps the Step 6 zone traces and furniture arrangement. The shared driveway remains continuous and each of its four polygons lifts as an illuminated edge. Only existing photographs are shown. Parking targets open the same shared parking image. Car colours, placement within each symbol and displayed bay numbers are visual aids.
- Both parking sheets describe the same layout. The sheet lists 38 spaces, with 37 readable parking symbols. Each level therefore shows the same 37 cars. There is no verified second allocation, basement section or ramp gradient. Separate cut planes use the same reference datum. Rise and separation in the exploded view are animations. The shallow ramp relief indicates direction only.
- If available, please supply the marked location of the remaining bay and a basement section with levels and gradients. A distinct second-deck drawing would take precedence over the shared sheet. The future Blender export still needs a visual check against the plan.

## Ground and site in Step 6

The stilt drawing governs the new layout. The plan shown in the viewer combines the traced walls, glass, piers, site and hall layout with finishes and furniture imagery from the previous overhead render. This is a projective cutaway over the 3D shell. Minor furniture, door leaf and finish details are illustrative. The drawing is marked N.T.S. Use the architect’s issued dimensions for construction checks.

| Drawing check | Decision |
| --- | --- |
| Site and approach | Follow the angled north boundary and use its break for vehicles. This alignment is an interpretation of the break. The separate main entrance is at the lobby steps. The 40 ft north road, 30 ft side roads and 8 m drives follow the labelled sides. |
| Building entry | The driveway is at ±0. The +1 ft mark establishes the interior deck. Other internal level changes are unconfirmed. Sills, door heights, glass types, finishes and furniture profiles are indicative. |
| Halls and kitchen | The stilt plan places eight round settings in the west banquet hall. The stage is on its east side. Leave the dining floor clear where the drawing shows no furniture. Keep the southeast kitchen and access from Dining to the southern service landing. The service label refers to access, with no claim of a separate room or area. |
| Courts | Retain 184 sq yd west and 144 sq yd east. The outline of the east court clears the stair. Do not infer an additional door to the east court. Play equipment in the earlier imagery is a design study. |
| Basement | Both supplied basement PDFs were identical. The common Basement 01 and 02 drawing shows 4.5 m aisles. The stilt sheet labels the ramp drive 5.4 m. The two independent plan traces place lift centres, stair runs and the ramp axis within approximately 0.1 m of one another. This is a registration check. No longitudinal section or basement depths were supplied. |
| Gallery | 15 selections have assigned room imagery. The remaining 16 use marked related views, including the driveways, lift cars, stairs, second office, service access and repeated washrooms. Gallery photos, 45° studies and walkthrough retain their original compositions. They can differ in furniture, planting and exterior details. |

## Typical-floor presentation in Step 5

- The supplied drawing is titled TYPICAL FLOOR PLAN (2ND TO 11TH FLOOR). Step 7 applies the same footprint to all eleven selected levels.
- The drawing shows one passenger lift opening west and one service lift opening north. The generic project record counts two passenger lifts. The furnished floor follows the two labelled shafts visible on this sheet. The east stair lands to the east and the south stair lands to the south. The main corridor measures 10 feet clear. The spaces beside the central bridge stay open.
- The Step 5 artwork remains in Full plan mode. The selected floor now uses solid geometry. The four apartment footprints track the drawing. Existing interior renders retain their original furniture, room labels and small differences in door, wall and window position. Use the drawing for construction measurements.
- Stone tiles, brass edges, shadows, handrails and lift finishes are presentation choices. The baseline tower geometry and original apartment galleries remain unchanged.

## Drawing register

The source PDFs are in `incoming/drawings`. Only processed images from `public` are used by the viewer. The earlier project and the original Step 1.2 archive supplied the shared source, the first three flats and the baseline for the comparisons.

| Source | Decision |
| --- | --- |
| `full.pdf`, typical floor plan | The title says 2nd to 11th floor. Step 7 uses Floor_01 through Floor_11 as instructed. |
| `ALLFLOORS.pdf`, area drawing | All four printed figures agree with full.pdf and the brief. No differences. |
| `common.pdf`, 18.08.2026 | The sheet is titled Stilt Floor Plan. The viewer calls this single level Ground. The printed ±0 and +1 ft marks are retained in the drawing. |
| SGA design presentation, 15.12.2026, 12 pages | Pages 3–5 show Reception, 6 shows Waiting Area and 7–11 show Banquet Hall. These are the nine embedded renders. The other pages have no further named room renders. |
| `incoming/basement/Basement-layout.webp`, 18.08.2026 | The screenshot is headed BASEMENT 01 & 02. One shared drawing supports two selectable cutaways. The matching basement.pdf was checked in Step 6 and is included in incoming/drawings. No vertical section was available. |

## Residential areas

| Flat | Wing | full.pdf, sft | ALLFLOORS.pdf, sft | Applied on floors 1–11, sft |
| --- | --- | ---: | ---: | ---: |
| A1 | SW | 2,788 | 2,788 | 2,788 |
| A2 | NW | 2,826 | 2,826 | 2,826 |
| A3 | NE | 3,037 | 3,037 | 3,037 |
| A4 | SE | 2,790 | 2,790 | 2,790 |

The labels are reproduced as sft without inferring a carpet, built-up or saleable area definition. Price and availability remain the original samples, with `mock: true`. Updating area has no effect on the stored sample amounts. The residential layout, areas, plans and photographs are shared. The frozen Step 1.2 facade keeps its existing level-specific fin, screen, planter and hanging-garden details. No residential or terrace geometry was altered.

## Ground schedule from common.pdf

| Printed label | Printed area |
| --- | ---: |
| Co.working space | 364 SQFT |
| Office, twice | 125.8 SQFT each |
| Reception | 258 SQFT |
| Multipurpose room | 484 SQFT |
| Indoor games room | 749.7 SQFT |
| Banquet hall | 2002.2 SQFT |
| Stage | 191 SQFT |
| Dining hall | 1611 SQFT |
| Kitchen | 192 SQFT |
| Men washroom, two by the entrance | 83 and 79 SQFT |
| Women washroom, by Dining | 61.6 SQFT |
| Men washroom, by Dining | 42.4 SQFT |
| Tot-lot area-01 | 144 SQ.YDS |
| Tot-lot area-02 | 184 SQ.YDS |

The two northern rooms both read MEN WASHROOM. Please confirm that repeated label before publication. The stage and hall labels remain separate. There is no inferred combined or net area. Main entrance, lobby, waiting area, lifts, stairs, drives and ramp approaches have no printed area in this sheet. No figures were computed for them.

The two green tot-lots are the open courts. Ground adds no roof above them. The pre-existing upper slab boundaries remain frozen where they overhang. The main entrance and the spaces by the drives are traced from the Ground sheet. Repeated office names and stair labels have distinct IDs and highlighted locations. Drive strips can be selected on the model, in the directory or on the drawing. The exterior follows the traced site boundary.

## Vertical and drawing limits

- The Ground group starts at ±0. The first floor stays at 6.31 m. The existing slab underside is at 5.86 m. The common finish uses the drawn +1 ft mark, with the original at-grade site outside. Upper storeys keep their 3.21 m pitch. The raised terrace datum is 41.62 m.
- These approval drawings say N.T.S. The viewer uses approximate plan traces registered by the printed 8 m drive and the basement 18 ft [5.49 m] reference. Numerical areas come only from the labels. Use issued dimensional drawings for construction.
- Wall and glazing spans extend to the existing slab underside. Sill, door-head and structural section details are unavailable. Openings are represented by gaps or glazing. Selecting Ground lowers the wall layer for visibility. The ramp, stairs, lifts and stage use plan markings where heights or gradients were absent.
- The basement sheet prints **38** car spaces once. I can identify **37** triangular bay markings. The unlabeled rectangle beside the stair has no parking symbol. The viewer reports 38 as printed and traces the 37 identifiable bays. Confirm the remaining bay and whether 38 applies to one level or both. No total was multiplied and no area was inferred.
- Both basement groups show the shared outline, columns, parking, ramp, stairs and lift cores as separate horizontal slices at the cut plane. No reliable basement depth, ramp slope or second layout was supplied. True vertically separated volumes would need a section or level datums. The current viewer adds a car at each clear symbol.
- The existing gate, canopy, booth, barriers, cars and landscape are presentation elements. Their placement was adjusted to follow the angled site. The canopy width, gate design and street context are indicative.

## Images, order and open items

All four flat plans are the supplied portrait WebP exports. Each flat uses its eight individual numbered renders. Overview collages, prompts, guides and the Blender file do not form part of a photo sequence. The viewer preserves each furnished image as supplied, including margins. The four flat images retain their original orientation. The drawing alignment and view cones indicate approximate positions only.

| # | A1 | A2 | A3 | A4 |
| ---: | --- | --- | --- | --- |
| 1 | Living and Drawing | Living and Drawing | Living and Drawing | Living and Drawing |
| 2 | Dining and Kitchen | Dining and Kitchen | Dining and Kitchen | Dining and Kitchen |
| 3 | Master Bedroom and Dressing | Master Bedroom and Dressing | Master Bedroom and Dressing | Master Bedroom and Dressing |
| 4 | Master Toilet | Master Toilet | Master Toilet | Master Toilet |
| 5 | Children’s Bedroom | Children’s Bedroom | Children’s Bedroom | Children’s Bedroom |
| 6 | Guest Bedroom | Guest Bedroom | Guest Bedroom | Guest Bedroom |
| 7 | Pooja | Pooja | Puja | Pooja |
| 8 | Outdoor Balcony | Dining Balcony | Outdoor Living | Outdoor Living |

### Common-area images in Step 4

The previous Step 4 overhead view used the exterior corners. Step 6 replaces its active plan with the registered stilt plate. Use the original stilt drawing to verify geometry. The alternate overview studies and oblique views are for visual review only. Step 5 replaces the separate residential picture board with the connected plan described above.

The additional camera positions and directions are estimated. The entrance image is the view into the lobby. The office image is assigned to the east office and shared as a representative view for the west office. The 83 sq ft washroom is the source for the other washroom references. The lift lobby view is shared with the lifts and adjacent stair. Both ramps reference the available parking image. Driveways and the other stair use the site views. References are labelled in the room panel. Both basements show the same parking view and drawing.

Tot-lot area-01 is the east court of 144 sq yd. Tot-lot area-02 is the west court of 184 sq yd. The lift lobby selection sits in the existing central passage and has no separate assigned area. To refine the estimated camera pins, see [editing instructions](CHANGELOG.md).
