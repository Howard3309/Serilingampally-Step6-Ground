import * as T from "three";
import {
  directions,
  facade,
  facePoint,
  galleryBands,
  planterWidth,
  wings,
  type Face,
  type Garden,
  type WingId,
} from "@/data/facade";
import {
  corridor,
  finCrown,
  FLOOR_COUNT,
  slabBottom,
  slabTop,
  soffitDepth,
  storey,
  wing,
} from "@/data/project";
import { Batch, railing } from "./geometry";
import type { Surfaces } from "./materials";

const { width: w, depth: d, radius: r } = wing;
const quarter = Math.PI / 2;
const yaw = { N: 0, E: -quarter, S: Math.PI, W: quarter };
const deck = slabTop + 0.025;
const soffitBottom = slabBottom + 0.02 - soffitDepth;
const ceiling = storey + soffitBottom;
const white = 0xfffefa;

// Half of the corner arc belongs to each abutting run. The same
// polyline drives both the close pickets and the distant ribbon.
function guardPaths(id: WingId, level: number) {
  const { x, z, depth } = wings[id];
  return directions.flatMap((face) =>
    facade[id][face][level - 1].runs.map(({ start, length }) => {
      const limit = face === "N" || face === "S" ? w : depth;
      const points: T.Vector2[] = [];
      const add = (u: number, out: number) => {
        const [ax, , az] = facePoint(id, face, u, 0, out);
        points.push(new T.Vector2(ax - x, az - z));
      };
      const arc = (end: boolean) => {
        for (let j = 0; j <= 4; j++) {
          const theta = ((end ? j : 4 - j) * Math.PI) / 16;
          const distance = r - (r - 0.12) * Math.sin(theta);
          add(end ? limit - distance : distance, (r - 0.12) * Math.cos(theta) - r);
        }
      };
      if (start < 0.001) arc(false);
      else add(start, -0.12);
      if (start + length > limit - 0.001) arc(true);
      else add(start + length, -0.12);
      return points;
    }),
  );
}

function slab(b: Batch, m: Surfaces, id: WingId, level: number) {
  const { x, z, depth } = wings[id],
    g = b.shapes;
  const fit: [number, number, number] = [1, 1, depth / d];
  b.add(
    "Floor slabs",
    g.rounded(w - 0.5, 0.24, d - 0.5, r - 0.2),
    m.chalk,
    [x, deck - 0.12, z],
    fit,
    0,
    0xd7cfc2,
  );
  b.add(
    "Cantilever balconies",
    g.rounded(w, slabTop - slabBottom, d, r),
    m.white,
    [x, (slabBottom + slabTop) / 2, z],
    fit,
    0,
    white,
  );
  b.add(
    "Soffits",
    g.rounded(w - 0.4, soffitDepth, d - 0.4, r - 0.18),
    m.wood,
    [x, soffitBottom + soffitDepth / 2, z],
    fit,
    0,
    0xffffff,
    false,
  );
  b.add(
    "Balcony LEDs",
    g.outline(w - 0.61, d - 0.61, r - 0.28, 0.022, 0.03),
    m.led,
    [x, soffitBottom - 0.006, z],
    fit,
    0,
    0xffffff,
    false,
  );
  if (level > FLOOR_COUNT) return;
  const paths = guardPaths(id, level);
  b.add(
    "Railings",
    g.get("near" + JSON.stringify(paths), () => railing(paths, 0.96, false)),
    m.rail,
    [x, slabTop, z],
    undefined,
    0,
    0xffffff,
    false,
  );
  // At distance batch both wings of each tower in one ribbon draw.
  if (id === "NW" || id === "NE") {
    const south = id === "NW" ? "SW" : "SE";
    const other = guardPaths(south, level);
    for (const path of other) for (const p of path) p.y += wings[south].z - z;
    const lines = [...paths, ...other];
    b.add(
      "Distant railings",
      g.get("far" + JSON.stringify(lines), () => railing(lines, 0.96, true)),
      m.ribbon,
      [x, slabTop, z],
      undefined,
      0,
      0xffffff,
      false,
    );
  }
}
function cladding(b: Batch, m: Surfaces, id: WingId, level: number) {
  const terrace = level > FLOOR_COUNT;
  const height = (terrace ? finCrown - slabBottom : storey) - 0.016;
  for (const dir of directions)
    for (const { face, at, width, thickness, offset } of facade[id][dir][Math.min(level, FLOOR_COUNT) - 1]
      .fins) {
      // Three shared blade profiles, including the deep return at the core.
      const wide = width > 2.8,
        thin = width < 1;
      const unit = wide ? 4 : thin ? 0.55 : 2;
      const depth = thin ? 1.5 : 1;
      const shape = b.shapes.rounded(unit, height, depth, thin ? 0.25 : 0.31);
      b.add(
        terrace ? "Cladding crown" : "Vertical fins",
        shape,
        m.clay,
        facePoint(id, face, at, slabBottom + height / 2, offset),
        [width / unit, 1, thickness / depth],
        yaw[face],
        0xeee8e5,
      );
      if (!terrace) {
        // Fine paired control joints. The blade remains continuous at the soffit.
        for (const y of [slabBottom + height + 0.008, slabBottom + 0.62])
          b.box(
            m.chalk,
            facePoint(id, face, at, y, offset + thickness / 2 - 0.006),
            [width - (thin ? 0.28 : 0.43), 0.023, 0.022],
            0x84533e,
            yaw[face],
            false,
          );
      }
    }
}
// A single curtain is vertically cropped, never tiled. A lower slice
// contains only the tails of the vines hanging from the upper slice.
function garden(b: Batch, m: Surfaces, id: WingId, face: Face, level: number, run: Garden) {
  const { start, width, length, floor, parapet } = run;
  const u = start + width / 2;
  const full =
    (parapet || run.continuation ? storey + finCrown - 0.15 : (length - 1) * storey + 1.52) - slabBottom;
  const offset = (level - floor) * storey;
  const height = Math.min(storey, full - offset);
  const mid = slabBottom + height / 2;
  const last = offset + height >= full - 1e-6;
  const rot = yaw[face];
  const count = Math.round(width / 0.145);
  for (let j = 0; j <= count; j++) {
    b.box(
      m.chalk,
      facePoint(id, face, start + (width * j) / count, mid, 0.19),
      [0.054, height, 0.125],
      0xadb1b5,
      rot,
      false,
    );
  }
  if (!offset)
    b.box(
      m.chalk,
      facePoint(id, face, u, slabBottom + 0.03, 0.19),
      [width + 0.05, 0.06, 0.14],
      0x8f9196,
      rot,
      false,
    );
  if (last)
    b.box(
      m.chalk,
      facePoint(id, face, u, slabBottom + height - 0.045, 0.205),
      [width + 0.05, 0.09, 0.17],
      0x505e38,
      rot,
      false,
    );
  const panel = b.shapes.get("curtain/" + [offset, full].join("/"), () => {
    const geom = b.shapes.plane.clone(),
      uv = geom.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setY(i, (offset + uv.getY(i) * height) / full);
    return geom;
  });
  const long = length === 2 || parapet || run.continuation;
  const texture = long ? (floor === 7 || parapet ? 0 : 2) : 1;
  b.add(
    "Green walls",
    panel,
    m.vines[texture],
    facePoint(id, face, u, mid, 0.295),
    [width, height, 1],
    rot,
    0xd9ebc9,
    false,
  );
}

function residence(b: Batch, m: Surfaces, id: WingId, i: number, rand: () => number) {
  const { x, z, depth: d } = wings[id],
    data = facade[id];
  const north = data.N[i].balconyDepth,
    south = data.S[i].balconyDepth;
  const east = data.E[i].balconyDepth,
    west = data.W[i].balconyDepth;
  const wallHeight = ceiling - slabTop + 0.02;
  b.add(
    "Recessed walls",
    b.shapes.box,
    m.chalk,
    [x + (east - west) / 2, slabTop + wallHeight / 2, z + (south - north) / 2],
    [w - east - west, wallHeight, d - north - south],
    0,
    0xfaf9f4,
  );
  for (const face of directions) {
    const { balconyDepth, planter, columns, gardens } = data[face][i];
    const rot = yaw[face];
    const at = (u: number, y: number, out: number) => facePoint(id, face, u, y, out);
    const isEnd = face === "N" || face === "S";
    const start = isEnd ? east : north,
      end = isEnd ? w - west : d - south;
    const span = end - start;
    if (!data[face][i].runs.length) continue;
    // Compact framed openings set back from the rail on all four faces.
    function opening(fraction: number, width: number, height: number, panes: number) {
      const u = start + span * fraction,
        y = ceiling - 0.22 - height / 2;
      b.box(
        m.chalk,
        at(u, y, 0.032 - balconyDepth),
        [width + 0.11, height + 0.1, 0.08],
        0xc7c7c4,
        rot,
        false,
      );
      const glass = rand() > 0.62 ? m.lit : m.glass;
      for (let k = 0; k < panes; k++) {
        const du = width * ((k + 0.5) / panes - 0.5);
        const value = 0.81 + 0.18 * rand();
        b.box(
          glass,
          at(u + du, y, 0.081 - balconyDepth),
          [width / panes - 0.045, height, 0.04],
          new T.Color(value, value, value),
          rot,
          false,
        );
      }
    }
    opening(0.2, 2.22, 1.84, 3);
    opening(0.49, 0.58, 0.56, 1);
    opening(0.8, 2.08, 1.48, 3);
    const core = data[face][i].corePier;
    if (core)
      b.add(
        "Round piers",
        b.shapes.column,
        m.clay,
        at(core.at, slabBottom + storey / 2, core.out),
        [core.diameter, storey, core.diameter],
        0,
        0xd8bcaa,
      );
    for (const u of columns)
      b.add(
        "Round piers",
        b.shapes.column,
        m.clay,
        at(u, (deck + ceiling) / 2, -1.0),
        [0.45, ceiling - deck, 0.45],
        0,
        0xf1d2c2,
      );
    if (planter !== null) {
      const top = 1.51;
      b.add(
        "Terracotta planters",
        b.shapes.rounded(planterWidth, top - slabBottom, 0.88, 0.33),
        m.clay,
        at(planter, (top + slabBottom) / 2, -0.075),
        undefined,
        rot,
      );
    }
    for (const run of gardens) garden(b, m, id, face, i + 1, run);
  }
  // The core side return is an off-white shear wall. Terminate the
  // enclosed portion at the corner reveal, clear of the balcony.
  const inside = z > 0 ? "S" : "N";
  const edge = x > 0 ? "E" : "W";
  const solid = w - 2.37;
  b.box(
    m.chalk,
    facePoint(id, inside, x > 0 ? solid / 2 : w - solid / 2, slabBottom + storey / 2, 0.058),
    [solid, storey, 0.18],
    0xfafaf7,
  );
  if (id === "SE") {
    b.box(m.chalk, facePoint(id, inside, 6.74, 1.51, 0.161), [8.52, 1.92, 0.04], 0x858489, 0, false);
    for (const u of [3.19, 5.66, 8.13, 10.6])
      b.box(m.chalk, facePoint(id, inside, u, 1.51, 0.19), [0.065, 1.92, 0.05], 0xdbdbd7, 0, false);
  } else
    for (const u of [3.3, 9.45]) {
      b.box(
        m.glass,
        facePoint(id, inside, x > 0 ? u : w - u, 1.64, 0.166),
        [1.62, 1.39, 0.04],
        0xc5c2c2,
        0,
        false,
      );
    }
  b.box(
    m.chalk,
    facePoint(id, edge, d / 2, slabBottom + storey / 2, -0.14),
    [0.31, storey, d - 0.16],
    0xf6f5ef,
  );
  if (id === "NE") {
    b.box(m.chalk, facePoint(id, "N", 14.43, slabBottom + storey / 2, -0.2), [0.64, storey, 0.46], 0xf8f8f5);
  }
  // Shadowed reveals at the ends of the gallery and top of each opening.
  if (id === "NW")
    b.box(m.chalk, facePoint(id, "N", 0.12, slabBottom + storey / 2, -0.45), [0.28, storey, 0.72], 0xe8e7df);
  // Occasional potted plants behind the open north rails in NORTH.
  if (z > 0) {
    const u = id === "NW" ? [0.9, 4.55, 7.45][i % 3] : i % 2 ? 13.95 : 10.1;
    const p = facePoint(id, "N", u, 0.47, -0.83);
    b.add("Planters", b.shapes.column, m.chalk, p, [0.49, 0.5, 0.49], 0, 0x908278, false);
    const shrub = b.shapes.get("shrub", () => new T.IcosahedronGeometry(1, 0));
    for (let j = 0; j < 4; j++) {
      b.add(
        "Balcony planting",
        shrub,
        m.chalk,
        [p[0] + (rand() - 0.5) * 0.45, 0.87 + rand() * 0.39, p[2] + (rand() - 0.5) * 0.42],
        [0.21 + rand() * 0.17, 0.29 + rand() * 0.31, 0.23 + rand() * 0.16],
        rand() * 4,
        j % 2 ? 0x4e662c : 0x354923,
        false,
      );
    }
  }
}

export function buildWing(b: Batch, m: Surfaces, id: WingId, level: number, rand: () => number) {
  slab(b, m, id, level);
  cladding(b, m, id, level);
  residence(b, m, id, level - 1, rand);
}

export function buildCrown(b: Batch, m: Surfaces, id: WingId) {
  slab(b, m, id, FLOOR_COUNT + 1);
  cladding(b, m, id, FLOOR_COUNT + 1);
  for (const face of directions) {
    for (const run of facade[id][face][FLOOR_COUNT - 1].gardens) {
      if (run.parapet) garden(b, m, id, face, FLOOR_COUNT + 1, run);
    }
  }
}

const span = wing.gap;

// Four white-framed cells between the west wings. A continuous shadow
// reveal masks the lift doors and open gaps behind the recessed blades.
export function gallery(b: Batch, m: Surfaces, level: number, base = 0) {
  const cell = span / 4;
  const edge = span / 2;
  const depth = corridor / 2;
  const low = -0.17,
    high = 1.55;
  b.box(m.chalk, [depth - 0.76, base + storey / 2, 0], [0.1, storey, span], 0x70635f, 0, false);
  b.box(m.white, [depth + 0.08, base + 0.035, 0], [0.44, 0.29, span], white);
  for (let j = 0; j <= 4; j++) {
    const z = (edge - 0.14) * (1 - j / 2);
    b.box(m.white, [depth + 0.04, base + storey / 2, z], [0.45, storey, 0.28], white);
  }
  const blades = Math.round(span / 0.118);
  for (let j = 0; j < blades; j++) {
    const z = edge - ((j + 0.5) * span) / blades;
    b.box(m.chalk, [depth - 0.05, base + high / 2, z], [0.135, high, 0.081], 0xe0e2e5, 0, false);
  }
  b.box(m.chalk, [depth - 0.05, base + high, 0], [0.17, 0.065, span], 0xe1e3e5, 0, false);
  for (const [start, width] of galleryBands[level] ?? []) {
    const z = edge - (start + width / 2) * cell;
    const wide = width > 2;
    const h = wide ? high - low + 0.42 : 2.52;
    b.box(m.chalk, [depth + 0.3, base + high - 0.025, z], [0.19, 0.105, width * cell], 0x637d42, 0, false);
    // Tile along the band only so leaves stay at balcony scale.
    const sections = Math.ceil(width);
    const length = (width * cell) / sections;
    for (let j = 0; j < sections; j++) {
      b.add(
        "Gallery gardens",
        b.shapes.plane,
        m.vines[wide ? 1 : 2],
        [depth + 0.41, base + high - h / 2, z + (j - (sections - 1) / 2) * length],
        [length + 0.015, h, 1],
        Math.PI / 2,
        0xdaefc3,
        false,
      );
    }
  }
}
