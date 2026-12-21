import { streetContext } from "./street";
import * as T from "three";
import { Batch, ShapeLibrary, frond, randomSeed } from "./geometry";
import { plot, world, type XY } from "@/data/stilt";
import { ft, project } from "@/data/project";
import type { Surfaces } from "./materials";

const pi = Math.PI;
const signs = [-1, 1];
const boundary = plot.map(world),
  X = (boundary[0][0] - boundary[5][0]) / 2;
const gateLeft = boundary[4][0],
  gateRight = boundary[3][0];
const gateX = (gateLeft + gateRight) / 2;
const front = (x: number) => {
  const [u, v] =
    x > boundary[1][0]
      ? boundary[0]
      : x >= gateRight
        ? boundary[2]
        : x >= gateLeft
          ? boundary[3]
          : boundary[4];
  const [r, d] =
    x > boundary[1][0]
      ? boundary[1]
      : x >= gateRight
        ? boundary[3]
        : x >= gateLeft
          ? boundary[4]
          : boundary[5];
  return v + ((d - v) * (x - u)) / (r - u);
};
const south = boundary[6][1],
  Z = front(gateX),
  yaw = Math.atan2(boundary[4][1] - boundary[3][1], gateRight - gateLeft);
const northRoad = ft(project.site.roadsFeet.north),
  sideRoad = ft(project.site.roadsFeet.west);
function gateway(b: Batch, m: Surfaces) {
  const g = b.shapes,
    z = 0;
  const x = 4.97,
    booth = -0.32;
  b.add("Porte-cochere", g.rounded(8.35, 0.223, 2.68, 0.5), m.metal, [0, 5.36, z]);
  b.add("Edge band", g.rounded(8.52, 0.065, 2.83, 0.59), m.metal, [0, 5.498, z], undefined, 0, 0x9c9491);
  b.add("Timber soffit", g.rounded(8.2, 0.064, 2.52, 0.46), m.wood, [0, 5.22, z]);
  b.add("Canopy LED", g.outline(8.02, 2.38, 0.42, 0.025, 0.041), m.led, [0, 5.177, z]);
  b.add(
    "Security cabin",
    g.rounded(2.09, 2.59, 0.42, 0.14),
    m.chalk,
    [x, 1.47, booth - 0.9],
    undefined,
    0,
    0xfafafa,
  );
  b.add(
    "Cabin glazing",
    g.rounded(2.04, 1.34, 1.82, 0.28),
    m.glass,
    [x, 1.48, booth + 0.15],
    undefined,
    0,
    0xc0d9e4,
  );
  b.box(m.chalk, [x - 0.86, 1.03, booth + 0.25], [0.94, 1.78, 1.78], 0xf8f8f5);
  for (const side of signs) {
    b.add("Cabin cladding", g.rounded(2.19, 0.69, 2.28, 0.26), m.clay, [x, 1.47 + side * 1.001, booth]);
    b.add("Cabin lighting", g.outline(2.21, 2.3, 0.26, 0.047, 0.066), m.led, [x, 1.47 + side * 0.659, booth]);
    b.box(m.led, [x + side * 1.065, 1.47, booth + 0.79], [0.039, 1.36, 0.038]);
    b.box(m.chalk, [x + side * 0.99, 1.47, booth + 0.79], [0.128, 1.36, 0.091], 0xf3f3f1);
  }
  for (const s of signs) {
    const left = s < 0;
    b.add(
      "Canopy supports",
      g.rounded(2.44, 5.09, 0.78, 0.388),
      m.clay,
      [s * 3.54, 2.69, z],
      [0.33, 1, 0.92],
      0,
    );
    const pivot = s * 2.92,
      angle = left ? 1.18 : pi - 1.18;
    b.box(m.chalk, [pivot, 0.808, z + 0.23], [0.386, 1.297, 0.41], 0xf34609);
    b.box(m.metal, [pivot, 1.487, z + 0.23], [0.412, 0.146, 0.423]);
    for (let i = 0; i < 18; i++) {
      const a = (i + 0.5) * 0.16;
      b.box(
        m.chalk,
        [pivot + Math.cos(angle) * a, 1.417 + Math.sin(angle) * a, z + 0.23],
        [0.16, 0.105, 0.084],
        i % 2 ? 0xa80f19 : 0xfffdf9,
        [0, 0, angle],
      );
    }
    b.add("Entry lights", g.plane, m.glow, [s * 1.5, 0.04, z], [10, 11, 1], [-pi / 2, 0, 0], 0xffffff, false);
  }
}
function roads(b: Batch, m: Surfaces) {
  const g = b.shapes;
  const horizontal: [number, number, number] = [-pi / 2, 0, 0];
  // Give the ground maps physical UVs independently of pavement size.
  function tiled(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    mat: T.Material,
    color = 0xffffff,
  ) {
    const plane = g.get(name + w + "t" + d, () => {
      const geo = new T.PlaneGeometry(w, d),
        uv = geo.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * d);
      return geo;
    });
    b.add(name, plane, mat, [x, y, z], undefined, horizontal, color, false);
  }
  tiled("Ground", 0, -0.025, 0, 1200, 1200, m.lawn);

  const edge = g.get("Front kerb", () => new T.BoxGeometry());
  const path = g.get("Front footway", () => new T.BoxGeometry());
  for (const i of [0, 2, 4]) {
    const [x, z] = boundary[i],
      [r, d] = boundary[i + 1],
      angle = Math.atan2(z - d, r - x),
      len = Math.hypot(r - x, z - d);
    b.add(
      "White kerb",
      edge,
      m.chalk,
      [(x + r) / 2, 0.061, (z + d) / 2 + 0.375],
      [len, 0.122, 0.1],
      angle,
      0xfff9ef,
      false,
    );
    b.add(
      "Footpath",
      path,
      m.pavers,
      [(x + r) / 2, 0.04, (z + d) / 2 + 0.185],
      [len, 0.08, 0.37],
      angle,
      0xeadcd2,
      false,
    );
  }
  // Use the PDF polygon, including the kink and vehicle opening on the north.
  function surface(name: string, points: XY[], height: number, mat: T.Material, tint: number) {
    const shape = g.get(
      name,
      () => new T.ShapeGeometry(new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))),
    );
    b.add(name, shape, mat, [0, height, 0], undefined, horizontal, tint, false);
  }
  surface("Driveway", boundary, 0.001, m.asphalt, 0xd5cdc3);
  const roadLine: XY[] = [[130, boundary[0][1]], ...boundary.slice(0, 6), [-130, boundary[5][1]]];
  surface(
    "North road",
    [
      ...roadLine,
      ...roadLine
        .slice()
        .reverse()
        .map(([x, z]): XY => [x, z + northRoad]),
    ],
    -0.003,
    m.asphalt,
    0xbcbec3,
  );
  for (const side of signs) {
    const x = side * (X + sideRoad / 2);
    tiled("Side roads", x, -0.007, 0, sideRoad, 350, m.asphalt);
    for (let k = -8; k <= 5; k++)
      b.box(m.markings, [x, 0.002, k * 5], [0.105, 0.008, 2.3], 0xd8d1bb, 0, false);
  }
  for (let k = -17; k <= 17; k++) {
    const x = k * 5;
    if (Math.abs(x) < 35 && Math.abs(x) > 21) continue;
    b.box(
      m.markings,
      [x, 0.009, front(Math.max(-X, Math.min(X, x))) + northRoad * 0.5],
      [2.52, 0.012, 0.12],
      0xede5d3,
      x < 7 && x > -X ? yaw : 0,
      false,
    );
  }
  for (let i = 0; i < boundary.length; i++) {
    if (i === 3) continue;
    const [x, z] = boundary[i],
      [r, d] = boundary[(i + 1) % boundary.length];
    const dist = Math.hypot(r - x, d - z),
      angle = Math.atan2(z - d, r - x),
      cx = (x + r) / 2,
      cz = (z + d) / 2;
    if (i < 5) {
      b.box(m.chalk, [cx, 0.26, cz], [dist, 0.52, 0.23], 0xc58c72, angle);
      for (const h of [0.56, 1.91]) b.box(m.metal, [cx, h, cz], [dist, 0.06, 0.095], 0xb4a698, angle);
      for (let j = 0; j < dist; j += 0.139)
        b.box(
          m.metal,
          [x + ((r - x) * j) / dist, 1.23, z + ((d - z) * j) / dist],
          [0.036, 1.36, 0.06],
          0xe0d2be,
          angle,
          false,
        );
      for (let j = 0; j < dist - 0.5; j += 6)
        b.box(
          m.chalk,
          [x + ((r - x) * j) / dist, 1, z + ((d - z) * j) / dist],
          [0.33, 2, 0.24],
          0xe2d4c6,
          angle,
        );
    } else {
      b.box(m.chalk, [cx, 0.86, cz], [dist, 1.72, 0.23], 0xc79a83, angle);
      b.box(m.chalk, [cx, 1.76, cz], [dist, 0.11, 0.31], 0xf3e5d9, angle);
    }
  }
}
function gardens(b: Batch, m: Surfaces) {
  const g = b.shapes,
    rand = randomSeed(827);
  const leaf = g.get("leaf", frond);
  function palm(x: number, z: number, h: number) {
    const trunk = g.get("trunk", () => new T.CylinderGeometry(0.116, 0.169, 1, 10));
    b.add("Palms", trunk, m.bark, [x, h / 2, z], [1, h, 1], 0, 0x786048);
    b.add("Crown", g.column, m.chalk, [x, h - 0.4, z], [0.45, 1.22, 0.45], 0, 0x777739);
    for (let k = 0; k < 32; k++) {
      const angle = k * 2.4 + rand() * 0.21,
        radius = ((1.62 + rand() * 0.58) * h) / 5;
      const pitch = -1.48 + (2.98 * k) / 32;
      b.add(
        "Palm canopy",
        leaf,
        m.leaves,
        [x, h, z],
        [radius * 1.29, radius, radius * 0.91],
        [pitch, angle, (rand() - 0.5) * 0.5],
        k > 23 ? 0xad9965 : 0xffffff,
      );
    }
    b.add("Contact", g.plane, m.shade, [x, 0.184, z], [4, 5, 1], [-pi / 2, 0, 0], 0xffffff, false);
  }
  const shrub = g.get("hedge", () => new T.DodecahedronGeometry(1));
  function hedge(x: number, z: number) {
    const t = rand();
    b.add(
      "Hedges",
      shrub,
      m.hedge,
      [x, 0.296 + t * 0.106, z],
      [0.34 + t * 0.11, 0.13 + t * 0.116, 0.34],
      rand() * 3,
      [0x575e23, 0x36471b, 0x677736, 0x4f6124][Math.floor(rand() * 4)],
      false,
    );
  }
  for (const s of signs) {
    for (const z of s > 0
      ? [26.8, 20.53, 12.8, 2.54, -8.23, -17.51, -26.65]
      : [21.32, 12.7, 3.5, -6.6, -17.1, -25.9])
      palm(s * (X + 0.34), z, 3.21 + rand() * 0.6);

    for (let z = south; z < front(s * X); z += 0.34) hedge(s * (X + 0.15), z);
  }
  for (let x = -21; x < 23; x += 8) palm(x, south - 0.35, 3.96 + rand() * 0.6);
  for (const x of [-21.2, -16, 2.7, 10.2, 18.7]) palm(x, front(x) + 0.16, 3.61);
  for (let x = -X; x <= X; x += 0.32) if (x < gateLeft - 1 || x > gateRight + 3.7) hedge(x, front(x) - 0.13);
  for (const s of signs) {
    for (const [x, z, H] of s < 0
      ? [
          [-15, front(-15) - 0.12, 6.17],
          [-32.75, 30.35, 14.31],
        ]
      : [
          [9.03, front(9.03) - 0.16, 6.17],
          [22.56, 28.24, 10.48],
        ]) {
      const kH = H / 8.76;
      const lamp = g.get("post", () => new T.CylinderGeometry(0.036, 0.066, 1, 9));
      b.add("Street lighting", lamp, m.metal, [x, 3.402 * kH, z], [1, 6.81 * kH, 1], 0, 0xafcc9a);
      for (const k of signs) {
        const arm = g.get(
          "sweep",
          () =>
            new T.TubeGeometry(
              new T.QuadraticBezierCurve3(
                new T.Vector3(0, 0, 0),
                new T.Vector3(0, 1.98, 0),
                new T.Vector3(1.6, 1.98, 0),
              ),
              10,
              0.036,
              6,
              false,
            ),
        );
        b.add("Lamp arm", arm, m.metal, [x, 6.78 * kH, z], [1.13, kH, 1], k === 1 ? 0 : pi, 0xafcc9a);
        b.add("Street lamps", g.rounded(0.7, 0.115, 0.26, 0.115), m.metal, [x + k * 1.845, 8.73 * kH, z]);
        b.box(m.nightLamps, [x + k * 1.845, 8.655 * kH, z], [0.55, 0.05, 0.21]);
        b.add(
          "Lamp glow",
          g.plane,
          m.glow,
          [x + k * 1.845, 8.56 * kH, z + 0.11],
          [1.78, 1.78, 1],
          0,
          0xffe9c3,
          false,
        );
      }
      b.add("Ground light", g.plane, m.glow, [x, 0.205, z], [10, 12, 1], [-pi / 2, 0, 0], 0xffd19f, false);
    }
  }
  // Crossed alpha-cutout crowns grouped into three instanced draws, with gaps at the roads.
  function tree(x: number, z: number, h: number, near: boolean) {
    const mat = m.trees[Math.floor(rand() * 3)],
      angle = rand() * pi;
    for (let j = 0; j < 2; j++)
      b.add(
        "Tree line",
        g.plane,
        mat,
        [x, h * 0.487, z],
        [h * (0.93 + rand() * 0.19), h, 1],
        angle + (j * pi) / 2,
        0xffffff,
        near,
      );
    if (near)
      b.add(
        "Root shadows",
        g.plane,
        m.shade,
        [x, 0.002, z],
        [h * 1.87, h * 1.16, 1],
        [-pi / 2, 0, 0],
        0xffffff,
        false,
      );
  }
  for (const s of signs) {
    for (let z = -67; z < 65; z += 7.5 + rand() * 4) {
      if ((z > 29 && z < 50) || (s < 0 && z > -18 && z < 10)) continue;
      tree(s * (X + sideRoad + 5.6 + rand() * 5), z, 6.6 + rand() * 4, true);
    }
    for (let x = -65; x < 65; x += 8.2) {
      if ((Math.abs(x) > 23 && Math.abs(x) < 40) || (s === 1 && x > -48 && x < 33)) continue;
      tree(x, s * (48 + rand() * 8), 10 + rand() * 8, true);
    }
  }
  for (let j = 0; j < 240; j++) {
    const a = j * 2.39996,
      distance = 76 + rand() * 78;
    const x = Math.sin(a) * distance,
      z = Math.cos(a) * distance;
    if ((Math.abs(x) > 24 && Math.abs(x) < 38) || (z > 29 && z < 49)) continue;
    tree(x, z, 6 + rand() * 7, false);
  }
  for (const [x, z, h] of [
    [21.98, 46.81, 13.15],
    [-39, 22, 9.2],
    [-39, 30.2, 10.21],
    [37, -13, 7.8],
    [39, -24, 7.65],
  ])
    tree(x, z, h, true);
  // Faded urban silhouettes behind the treeline.
  for (let j = 0; j < 190; j++) {
    const a = 2.4 * j,
      dist = 162 + rand() * 116,
      h = 9 + rand() ** 2 * 25;
    const x = Math.sin(a) * dist,
      z = Math.cos(a) * dist,
      w = 7 + rand() * 12;
    const c = rand() > 0.5 ? 0xbac7ce : 0xede0ce;
    b.box(m.skyline, [x, h * 0.5, z], [w, h, w * 0.81], c, 0.1 * rand(), false);
    b.box(m.skyline, [x, h, z], [w * 0.45, 3, w * 0.41], c, 0, false);
  }
}
export function buildSite(g: ShapeLibrary, m: Surfaces) {
  const b = new Batch(g, new T.Group());
  b.root.name = "Site";
  roads(b, m);
  // Align the retained gate design with the measured six-metre break.
  const portal = new Batch(g, new T.Group());
  gateway(portal, m);
  const gate = portal.finish();
  gate.rotation.y = yaw;
  gate.position.set(gateX, 0, Z);
  gate.name = "North gateway";
  b.root.add(gate);
  gardens(b, m);
  streetContext(b, m);
  const site = b.finish();
  site.updateMatrixWorld(true);
  return site;
}
