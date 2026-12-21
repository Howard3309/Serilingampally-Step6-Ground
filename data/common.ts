import media from "./flats/common.generated.json";
import type { Shot, Plan } from "./flats/media";
export type Point = [number, number];
import { scale, world, plot } from "./stilt";
export const metresPerUnit = scale;
export const groundXZ = world;
export const groundUV = ([u, v]: Point): Point => [(u / 2.1 + 128) / 727, (v / 2.1 + 152) / 985];
export const groundPlan: Plan | null = media.plan;
export const commonShots: Shot[] = media.shots;
export const rect = (x: number, y: number, r: number, b: number): Point[] => [
  [x, y],
  [r, y],
  [r, b],
  [x, b],
];
function zone(
  id: string,
  name: string,
  polygon: Point[],
  sqft: number | null = null,
  pattern?: RegExp,
  unit = "SQFT",
) {
  const shots = commonShots.filter((s) =>
    (pattern ?? new RegExp("^" + id.replaceAll("-", " ") + "(?: |$)", "i")).test(s.room),
  );
  return {
    id,
    name,
    polygon,
    area: sqft === null ? null : sqft + " " + unit,
    image: shots[0]?.src ?? null,
    hotspots: shots,
  };
}
// The green tot-lots are the two open courts on the sheet. Do not
// duplicate these areas or infer a separate stage deduction.
export const zones = [
  zone("reception", "Reception", rect(546, 210, 751, 346), 258),
  zone("waiting", "Waiting area", rect(186, 322, 349, 412), null, /^waiting area/i),
  zone(
    "banquet",
    "Banquet hall",
    [
      [7.3, 983],
      [440, 983],
      [440, 1117],
      [336, 1117],
      [336, 1323],
      [440, 1323],
      [440, 1467.7],
      [7.3, 1467.7],
    ],
    2002.2,
    /^banquet hall/i,
  ),
  zone("entrance", "Main entrance", rect(280, 62, 422, 108), null, /^main entrance/i),
  zone("lobby", "Lobby", [
    [296, 108],
    [546, 108],
    [546, 597],
    [440, 597],
    [440, 414],
    [350, 414],
    [350, 322],
    [186, 322],
    [186, 414],
    [120, 414],
    [120, 244],
    [296, 244],
  ]),
  zone("co-working", "Co.working space", rect(7.3, 108, 296, 244), 364, /^co.?working/i),
  zone("office-west", "Office", rect(546, 63, 650, 210), 125.8),
  zone("office-east", "Office", rect(650, 63, 751, 210), 125.8),
  zone("multipurpose", "Multipurpose room", rect(546, 346, 751, 597), 484),
  zone("indoor-games", "Indoor games room", rect(7.3, 414, 440, 597), 749.7),
  zone("stage", "Stage", rect(336, 1117, 440, 1323), 191),
  zone(
    "dining",
    "Dining hall",
    [
      [546, 983],
      [979, 983],
      [979, 1118],
      [889, 1118],
      [889, 1201],
      [979, 1201],
      [979, 1285],
      [889, 1285],
      [889, 1349],
      [779, 1349],
      [779, 1467.7],
      [546, 1467.7],
    ],
    1611,
  ),
  zone("kitchen", "Kitchen", rect(779, 1349, 979, 1467.7), 192),
  zone("men-1", "Men washroom", rect(7.3, 244, 120, 331), 83, /^washroom/i),
  zone("men-2", "Men washroom", rect(7.3, 331, 120, 414), 79),
  zone("women", "Women washroom", rect(889, 1118, 979, 1201), 61.6),
  zone("men-3", "Men washroom", rect(889, 1285, 979, 1349), 42.4),
  zone(
    "tot-lot-01",
    "Tot-lot area-01",
    [
      [619, 597],
      [979, 597],
      [979, 983],
      [654, 983],
      [654, 814],
      [738, 814],
      [738, 703],
      [619, 703],
    ],
    144,
    undefined,
    "SQ.YDS",
  ),
  zone(
    "tot-lot-02",
    "Tot-lot area-02",
    [
      [7.3, 597],
      [440, 597],
      [440, 686],
      [406, 686],
      [406, 798],
      [440, 798],
      [440, 983],
      [7.3, 983],
    ],
    184,
    undefined,
    "SQ.YDS",
  ),
  // Passage between the courtyard edges, clear of the lift wells and stairs.
  zone("lift-lobby", "Lift lobby", [
    [440, 597],
    [546, 597],
    [546, 671],
    [619, 671],
    [619, 703],
    [602, 703],
    [602, 814],
    [654, 814],
    [654, 910],
    [546, 910],
    [546, 983],
    [546, 1173],
    [440, 1173],
    [440, 798],
    [406, 798],
    [406, 686],
    [440, 686],
  ]),
  zone("passenger-lift", "Passenger lift", rect(546, 597, 619, 671)),
  zone("service-lift", "Service lift", rect(546, 910, 654, 983)),
  zone("stair-1", "Stairs", rect(602, 703, 738, 814)),
  zone("stair-2", "Stairs", rect(440, 1173, 546, 1372)),
  zone("exit", "Basement 01 exit way", rect(751, 63, 844, 597)),
  zone("entry", "Basement 1 entry way", rect(844, 63, 938, 597)),
  zone("rear-service", "Back door for service", rect(440, 1372, 546, 1467.7)),
  zone("drive-north", "8 m wide drive way", [
    ...plot.slice(0, 6),
    [1240.7, 63],
    [546, 63],
    [546, 108],
    [422, 108],
    [422, 62],
    [280, 62],
    [280, 108],
    [-254.2, 108],
  ]),
  zone("drive-west", "8 m wide drive way", rect(-254.2, 108, 7.3, 1467.7)),
  zone("drive-east", "8 m wide drive way", rect(979, 63, 1240.7, 1467.7)),
  zone("drive-south", "8 m wide drive way", rect(-254.2, 1467.7, 1240.7, 1729.3)),
];
export type Zone = (typeof zones)[number];
export const findZone = (id: string) => zones.find((z) => z.id === id);
