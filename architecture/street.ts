import * as T from "three";
import { Batch, type Point } from "./geometry";
import type { Surfaces } from "./materials";

// Longitudinal stations of the painted shell and the inset glasshouse.
// Each section has a shoulder, a rolled edge and a slightly crowned top.
type Section = [number, number, number, number, number];
function coachwork(rows: Section[]) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (const [x, bottom, top, span, roof] of rows) {
    const i = positions.length / 3;
    const roll = Math.min(0.08, (top - bottom) * 0.22);
    const ring = [
      [0, bottom],
      [-span * 0.91, bottom],
      [-span, bottom + roll],
      [-span, top - roll],
      [-roof, top],
      [0, top + 0.025],
      [roof, top],
      [span, top - roll],
      [span, bottom + roll],
      [span * 0.91, bottom],
    ];
    const n = ring.length;
    ring.forEach(([z, y], j) => {
      positions.push(x, y, z);
      uv.push((x + 2.4) / 4.8, j / n);
      const a = i + j,
        b = i + ((j + 1) % n);
      if (i) indices.push(a - n, a, b, b, b - n, a - n);
    });
    if (!i || i === n * (rows.length - 1))
      for (let j = 1; j < n - 1; j++) indices.push(i, i + j + (i ? 1 : 0), i + j + (i ? 0 : 1));
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function vehicle(b: Batch, m: Surfaces, x: number, z: number, yaw: number, hatch: boolean) {
  const g = b.shapes,
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    length = hatch ? 0.87 : 1;
  const color = hatch ? 0xb80e1a : 0xf4f5fa;
  const pos = (a: number, y: number, v = 0): Point => [
    x + a * c * length + v * s,
    y + 0.023,
    z - a * s * length + v * c,
  ];
  const body = g.get("saloon", () =>
    coachwork([
      [-2.36, 0.28, 0.82, 0.77, 0.73],
      [-2.24, 0.2, 0.88, 0.92, 0.81],
      [-1.5, 0.19, 0.89, 0.965, 0.9],
      [0.96, 0.19, 0.855, 0.972, 0.91],
      [1.94, 0.2, 0.8, 0.941, 0.82],
      [2.28, 0.245, 0.72, 0.865, 0.78],
      [2.36, 0.34, 0.67, 0.71, 0.63],
    ]),
  );
  const glass = g.get(hatch ? "hatchGlass" : "sedanGlass", () =>
    coachwork([
      [hatch ? -2.17 : -1.94, 0.815, 0.916, 0.822, 0.78],
      [hatch ? -1.83 : -0.98, 0.83, 1.39, 0.885, 0.708],
      [-0.42, 0.83, 1.45, 0.902, 0.72],
      [0.36, 0.823, 1.415, 0.88, 0.693],
      [1.24, 0.8, 0.9, 0.824, 0.744],
    ]),
  );
  b.add("Car bodies", body, m.paint, pos(0, 0), [length, 1, 1], yaw, color);
  b.add("Windscreens", glass, m.glass, pos(0, 0), [length, 1, 1], yaw, 0x354252);
  b.add(
    "Car roofs",
    g.rounded(1.47, 0.062, 1.42, 0.25),
    m.paint,
    pos(hatch ? -0.67 : -0.32, 1.435),
    [hatch ? 1.32 : 1, 1, 1],
    yaw,
    color,
  );
  for (const side of [-1, 1]) {
    b.box(
      m.paint,
      pos(-0.27, 1.15, side * 0.82),
      [0.083, 0.575, 0.04],
      0x171923,
      [-side * 0.305, yaw, 0],
      false,
    );
    b.box(m.paint, pos(0.79, 1.134, side * 0.72), [0.064, 1, 0.059], color, [-side * 0.23, yaw, 1.02]);
    b.box(
      m.paint,
      pos(hatch ? -1.97 : -1.46, 1.14, side * 0.72),
      [0.095, hatch ? 0.61 : 1.12, 0.075],
      color,
      [-side * 0.25, yaw, hatch ? -0.51 : -1.1],
    );
    b.box(m.paint, pos(0.81, 0.99, side * 0.963), [0.192, 0.111, 0.257], color, yaw);
    for (const a of [-1, 1]) {
      const wheel = (offset: number) => pos(1.506 * a, 0.337, side * offset);
      b.add("Tyres", g.column, m.paint, wheel(0.904), [0.665, 0.218, 0.665], [pi / 2, yaw, 0], 0x16171a);
      b.add("Wheel rims", g.column, m.paint, wheel(1.015), [0.45, 0.025, 0.45], [pi / 2, yaw, 0], 0x646871);
      for (let i = 0; i < 6; i++)
        b.box(m.paint, wheel(1.032), [0.415, 0.028, 0.019], 0xc5c8ca, [0, yaw, (i * pi) / 6], false);
      b.box(m.paint, pos(0.56 * a - 0.31, 0.775, side * 0.95), [0.22, 0.036, 0.042], color, yaw);
    }
    b.box(m.paint, pos(-2.354, 0.716, side * 0.63), [0.077, 0.133, 0.414], 0xb71722, yaw + 0.21 * side);
    b.box(m.paint, pos(2.301, 0.63, side * 0.63), [0.107, 0.115, 0.398], 0xd9e4fa, yaw - 0.21 * side);
    b.box(m.paint, pos(2.397 * side, 0.46), [0.045, 0.16, 0.53], 0xe2e3e4, yaw);
  }
  b.box(m.paint, pos(2.35, 0.526), [0.04, 0.263, 0.88], 0x11131a, yaw);
  b.add(
    "Wheel shadows",
    g.plane,
    m.shade,
    pos(0, 0.015),
    [7 * length, 3.3, 1],
    [-pi / 2, yaw, 0],
    0xffffff,
    false,
  );
}
const pi = Math.PI;

export function streetContext(b: Batch, m: Surfaces) {
  vehicle(b, m, -10.6, 35.8, 0.145, false);
  vehicle(b, m, 15.17, 37.72, pi, true);
  // Concrete neighbour beyond the east road. Window strips, reveals and
  // the end stair bay use one box batch, independent of the tower levels.
  const grey = 0x727783,
    greyBlue = 0x454e5a;
  const wall = (x: number, y: number, z: number, w: number, h: number, d: number, tint: number) =>
    b.add("East neighbour", b.shapes.box, m.neighbour, [x, y, z], [w, h, d], 0, tint, false);
  wall(-55.25, 15.72, -9, 35, 31.44, 14, grey);
  wall(-39.52, 16.14, -1.63, 3.22, 32.28, 2.38, 0x4a515a);
  for (let j = 0; j < 10; j++) {
    const y = 1.93 + j * 2.96;
    wall(-39.52, y, -0.39, 2.84, 2.58, 0.13, 0x3b5056);
    wall(-55.25, y + 0.98, -1.94, 35, 0.37, 0.29, 0xbcbabb);
    wall(-37.73, y + 1.01, -9, 0.075, 0.083, 14, 0x6d6c6e);
    for (let col = 0; col < 8; col++) {
      const x = -45.1 - 3.85 * col;
      wall(x, y, -1.94, 3.36, 1.61, 0.175, greyBlue);
      for (const u of [-1.66, -0.55, 0.55, 1.66]) wall(x + u, y, -1.82, 0.08, 1.63, 0.109, 0xb3b2af);
      if (!j) wall(x + 1.87, 15.72, -1.88, 0.31, 31.44, 0.24, 0xaba9a7);
    }
  }
}
