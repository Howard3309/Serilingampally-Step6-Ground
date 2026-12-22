import { FLOOR_COUNT, halfX, projection, wing } from "./project";

export type WingId = "NW" | "NE" | "SW" | "SE";
export const directions = ["N", "E", "S", "W"] as const;
export type Face = (typeof directions)[number];
const x = halfX - wing.width / 2;
const centre = (depth: number) => (wing.gap + depth) / 2;
export const wings = {
  NW: { x, z: centre(wing.depth), depth: wing.depth },
  NE: { x: -x, z: centre(wing.eastDepth), depth: wing.eastDepth },
  SW: { x, z: -centre(wing.rearDepth), depth: wing.rearDepth },
  SE: { x: -x, z: -centre(wing.rearDepth), depth: wing.rearDepth },
} satisfies Record<WingId, { x: number; z: number; depth: number }>;
export const wingIds = Object.keys(wings) as WingId[];

// u is a distance along a compass axis. Only the outward offset changes
// sign between opposite faces. No reflected matrices or reversed schedules.
export function facePoint(
  id: WingId,
  face: Face,
  u: number,
  y: number,
  out: number,
): [number, number, number] {
  const w = wing.width;
  const { x, z, depth: d } = wings[id];
  switch (face) {
    case "N":
      return [x - w / 2 + u, y, z + d / 2 + out];
    case "S":
      return [x - w / 2 + u, y, z - d / 2 - out];
    case "W":
      return [x + w / 2 + out, y, z + d / 2 - u];
    case "E":
      return [x - w / 2 - out, y, z + d / 2 - u];
  }
}

// Metres from the NORTH edge on both E/W faces, or from the EAST edge on
// both N/S faces. Always advance south or west, regardless of the wing.
// A run begins at its lowest floor. The renderer clips its continuous UVs
// at each slab so no hanging panel bridges two moving selection groups.
export type Garden = {
  floor: number;
  start: number;
  width: number;
  length: 1 | 2;
  parapet?: boolean;
  continuation?: boolean;
};
export type Run = { start: number; length: number };
export type Fin = { face: Face; at: number; width: number; thickness: number; offset: number };
type Pier = { at: number; out: number; diameter: number };
export type Elevation = {
  corePier?: Pier;
  runs: Run[];
  balconyDepth: number;
  planter: number | null;
  gardens: Garden[];
  columns: readonly number[];
  fins: readonly Fin[];
};
export const planterWidth = 3.27;
const w = wing.width;
const fin = (face: Face, at: number, width: number, thickness: number, offset: number): Fin => ({
  face,
  at,
  width,
  thickness,
  offset,
});
// NORTH broad blade at x 514–662, return at 817–834. The far side
// has a single open run to the 1160–1241 blade and a short slot beyond.
export const fins: Record<WingId, Fin[]> = {
  NW: [
    fin("N", 11.65, 3.2, 0.81, 0.04),
    fin("N", 14.84, 1.36, 0.84, -0.04),
    fin("W", 0.96, 2.65, 0.69, 0.06),
    fin("W", wing.depth + 0.2, 0.54, 1.23, -0.25),
  ],
  NE: [fin("N", 5.92, 5.68, 0.86, 0.01), fin("N", w - 0.14, 0.55, 3.08, -1.21)],
  SW: [fin("W", -0.21, 0.54, 3.13, -1.155), fin("S", 11.65, 3.2, 0.81, 0.04)],
  SE: [
    fin("E", 1.06, 2.58, 2.98, -1.08),
    fin("S", 5.92, 5.68, 0.86, 0.01),
    fin("S", w - 0.14, 0.55, 2.02, -0.68),
  ],
};
// Measured from the opening jamb, the two WEST_SIDE box axes are
// 9.19 m into their runs. A wide corner blade takes the place of the
// narrow jamb at the front. The open bays translate by 27.1 m.
const jamb = { NW: 2.35, SW: 0.72 };
const offsetToBox = 9.19;
const west = (start: number, short: boolean): Garden[] => {
  const run = (floor: number, offset: number, width: number, length: 1 | 2 = 1): Garden => ({
    floor,
    start: start + offset,
    width,
    length,
  });
  return [
    run(1, 3.29, 4.26),
    run(2, 3.29, 4.26),
    run(3, 0, 4.82, 2),
    ...(short ? [run(5, 0, 4.43)] : []),
    run(5, 4.43, 3.12, 2),
    run(7, 0, 4.43, 2),
    run(9, 0, 7.55),
    { ...run(10, 3.29, 4.26), continuation: true },
    { ...run(FLOOR_COUNT, 3.29, 4.26), parapet: true },
  ];
};
// NORTH_EAST has a wider first opening and an unplanted rear stack.
const east: Garden[] = [
  { floor: 1, start: 6.92, width: 4.46, length: 1 },
  { floor: 2, start: 6.92, width: 4.46, length: 1 },
  { floor: 3, start: 3.46, width: 4.91, length: 2 },
  { floor: 5, start: 3.46, width: 4.63, length: 1 },
  { floor: 5, start: 8.09, width: 3.29, length: 2 },
  { floor: 7, start: 3.46, width: 4.63, length: 2 },
  { floor: 9, start: 3.46, width: 7.92, length: 1 },
  { floor: 10, start: 6.92, width: 4.46, length: 1, continuation: true },
  { floor: FLOOR_COUNT, start: 6.92, width: 4.46, length: 1, parapet: true },
];

type Plan = {
  runs: [number, number][];
  planter?: number;
  gardens?: Garden[];
  columns?: number[];
  corePier?: Pier;
  depth?: number;
};
// Run coordinates are [start, end] in facePoint coordinates. The
// continuous deck goes behind the cladding and the exposed guard stops
// at each jamb. Keep the two sides of each core wall closed.
function elevation(id: WingId, faces: Record<Face, Plan>) {
  const result = {} as Record<Face, Elevation[]>;
  for (const dir of directions) {
    const f = faces[dir];
    result[dir] = Array.from({ length: FLOOR_COUNT }, (_, i) => ({
      runs: f.runs.map(([start, end]) => ({ start, length: end - start })),
      balconyDepth: f.depth ?? projection,
      planter: f.planter ?? null,
      columns: f.columns ?? [],
      corePier: f.corePier,
      fins: fins[id].filter((fin) => fin.face === dir),
      gardens: (f.gardens ?? []).filter((g) => g.floor <= i + 1 && i + 1 < g.floor + g.length),
    }));
  }
  return result;
}
export const facade = {
  NW: elevation("NW", {
    N: {
      runs: [
        [0, 10.05],
        [13.25, 14.16],
      ],
      columns: [3.83, 7.05],
    },
    W: { runs: [[jamb.NW, wing.depth]], planter: jamb.NW + offsetToBox, gardens: west(jamb.NW, true) },
    E: { runs: [] },
    S: { runs: [[12.96, w]] },
  }),
  NE: elevation("NE", {
    N: {
      runs: [
        [0, 3.08],
        [8.76, 14.14],
      ],
      corePier: { at: w - 0.09, out: 0.25, diameter: 0.54 },
    },
    E: { runs: [[0, wing.eastDepth]], planter: 13.02, gardens: east },
    W: { runs: [] },
    S: { runs: [[0, 2.37]] },
  }),
  SW: elevation("SW", {
    N: { runs: [[12.96, w]] },
    E: { runs: [] },
    S: {
      runs: [
        [0, 10.05],
        [13.25, w],
      ],
    },
    W: { runs: [[jamb.SW, wing.rearDepth]], planter: jamb.SW + offsetToBox, gardens: west(jamb.SW, false) },
  }),
  SE: elevation("SE", {
    N: { runs: [[0, 2.37]] },
    W: { runs: [] },
    E: { runs: [[2.35, wing.rearDepth]], planter: 11.2 },
    S: {
      runs: [
        [0, 3.08],
        [8.76, 14.14],
      ],
    },
  }),
} satisfies Record<WingId, Record<Face, Elevation[]>>;

// West gallery, from the north jamb in units of one of the four cells.
// Row zero belongs to the stilt. Residential bands use the floor number.
export const galleryBands: readonly [number, number][][] = [
  [[0, 3]],
  [[0, 1.65]],
  [
    [0, 2.5],
    [2.5, 1.5],
  ],
  [[0, 3]],
  [[1.4, 1.6]],
  [],
  [[0, 1.65]],
  [[1.4, 1.6]],
  [[0, 3]],
  [[1.4, 1.6]],
  [[0, 3]],
];
