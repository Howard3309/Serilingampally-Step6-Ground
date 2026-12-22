import * as T from "three";
import layout from "@/data/typical-layout.json";
import { corridor, wing, halfX } from "@/data/project";
import { basementXZ, bays, ramp, lifts, stairs, outline, columns, type Box } from "@/data/basement";
import { world, scale, origin, lines, solids, strip, piers } from "@/data/stilt";
import { zones } from "@/data/common";
import { Kit, type Pt } from "./kit";
import { buildGround } from "./common";
import { ShapeLibrary } from "./geometry";
import { surfaces, mapNames } from "./materials";
const wall = 0x8b7561,
  brass = 0xc8a15c,
  cream = 0xf7e6cf;
export function bridge() {
  const u = corridor / layout.corridor[2],
    b = new Kit((x, y) => [
      halfX - (x - layout.bounds[0]) * u,
      wing.eastDepth + wing.gap / 2 - (y - layout.bounds[1]) * u,
    ]);
  const [x, y, w, h] = layout.corridor;
  b.rect(x, y, x + w, y + h, -0.32, 0.36, 0xdbc2a5, 4);
  b.rect(
    x + w,
    layout.passenger.rect[1],
    layout.service.rect[0] + 40,
    layout.service.rect[1] + 66,
    -0.32,
    0.36,
    0xd8c1ac,
    4,
  );
  for (const item of [layout.passenger, layout.service]) {
    const [x, y, w, d] = item.rect;
    b.rect(x, y, x + w, y + d, 0.04, 0.14, 0x716559);
    for (const a of [x, x + w - 4]) b.rect(a, y, a + 4, y + d, 0.04, 1.28, wall);
    for (const a of [y, y + d - 4]) b.rect(x, a, x + w, a + 4, 0.04, 1.28, wall);
    const [a, r] = item.opening;
    if (item.side === "north") b.rect(a, y - 1, r, y + 6, 0.04, 1.32, brass);
    else b.rect(x - 1, a, x + 6, r, 0.04, 1.32, brass);
  }
  for (const [x, y, w, d] of layout.stairs) {
    const s = w < d;
    b.rect(x, y, x + w, y + d, -0.3, 0.35, 0xa59781);
    for (let j = 0; j < 9; j++)
      for (const a of [0, 1]) {
        const delta = ((s ? d : w) * 0.7) / 9;
        const t = j * delta;
        const [l, u] = s ? [x + (w * a) / 2, y + t] : [x + t, y + (d * a) / 2];
        b.rect(
          l,
          u,
          l + (s ? w / 2 : delta),
          u + (s ? delta : d / 2),
          0.05,
          0.05 + 0.056 * (a ? 17 - j : j),
          cream,
        );
      }
    b.rect(s ? x : x + w * 0.7, s ? y + d * 0.7 : y, x + w, y + d, 0.05, 0.52, 0xe7d6bc);
  }
  return b;
}
export const parkingTargets = [
  ...bays.map((box, i) => ({
    box,
    id: "bay-" + (i + 1),
    title: "Parking bay " + String(i + 1).padStart(2, "0"),
  })),
  ...lifts.map((box, i) => ({ box, id: "lift-" + i, title: i ? "Service lift" : "Passenger lift" })),
  ...stairs.map((box, i) => ({ box, id: "steps-" + i, title: i ? "South stair" : "Central stair" })),
  { box: ramp, id: "ramp", title: "Basement ramp" },
];
export function parking() {
  const b = new Kit((x, z) => basementXZ([x, z]));
  b.rect(70, 294, 937, 1426, -0.34, 0.34, 0x928e86, 4);
  // Follow the sloping edge with narrow strips. No estimated storey depth.
  for (let i = 0; i < 110; i++) {
    const x = 408 + (i * 529) / 110;
    b.rect(x, 282 - (i * 75) / 110, x + 529 / 110, 294, -0.34, 0.34, 0x928e86, 4);
  }
  const line = (a: number, z: number, x: number, y: number, c: number, h = 0.06) => {
    b.add((a + x) / 2, (z + y) / 2, Math.hypot(x - a, y - z), 2.4, 0.011, h, c, 0, -Math.atan2(y - z, x - a));
  };
  outline.forEach(([x, y], i) => {
    const [r, d] = outline[(i + 1) % outline.length];
    line(x, y, r, d, 0xd1c5af, 0.59);
  });
  const palette = [0xf1e8db, 0x667685, 0xc8c7be, 0x34363d, 0x8d3830, 0x213342, 0xd4dbde, 0xaca599];
  for (const [
    i,
    {
      id,
      box: [x, y, r, d],
    },
  ] of parkingTargets.entries()) {
    b.zone = id;
    const cx = (x + r) / 2,
      cy = (y + d) / 2;
    b.rect(x, y, r, d, 0, 0.042, 0xb6b1a5, 4);
    for (const t of [x, r]) b.rect(t - 1, y, t + 1, d, 0.044, 0.012, 0xfff5d6, 7);
    for (const t of [y, d]) b.rect(x, t - 1, r, t + 1, 0.044, 0.012, 0xfff5d6, 7);
    if (id.startsWith("bay-")) {
      const dir = x === 75 || x === 551 || x === 815 ? -1 : 1;
      const car = palette[(i * 13 + Math.floor(i / 4)) % palette.length];
      const piece = (a: number, z: number, w: number, l: number, h: number, t: number, c: number, k = 1) =>
        b.add(cx + a * dir, cy + z, w, l, h, t, c, k);
      piece(0, 0, 103, 46, 0.056, 0.02, 0x625e59);
      piece(0, 0, 97, 40, 0.23, 0.52, car);
      piece(0, 0, 95, 39, 0.58, 0.32, car);
      piece(3, 0, 63, 36, 0.83, 0.38, 0x273843);
      piece(4, 0, 44, 33, 1.17, 0.14, car);
      piece(-37, 0, 19, 34, 0.864, 0.055, car);
      for (const s of [-1, 1]) {
        piece(5, 18 * s, 3, 1, 0.83, 0.41, car);
        piece(-18, s * 20, 6, 5, 0.88, 0.09, car);
        piece(-47, 13 * s, 3, 10, 0.57, 0.16, 0xfdf4d3);
        piece(47, 13 * s, 3, 10, 0.59, 0.13, 0xbd453d);
        for (const dx of [-31, 30]) piece(dx, 19 * s, 14, 4, 0.08, 0.49, 0x222328);
      }
    } else if (id === "ramp") {
      // Surface relief gives a direction cue. The sheet provides no slope or RL.
      for (let j = 0; j < 60; j++) {
        const v = y + ((d - y) * j) / 60,
          h = 0.78 * (1 - j / 60);
        b.rect(x, v, r, v + (d - y) / 60, 0.045, h + 0.08, 0x69696a);
        if (j % 4 < 2) b.rect(cx - 1, v, cx + 1, v + (d - y) / 60, 0.13 + h, 0.025, 0xf4ebcf, 7);
        if (j === 10 || j === 44) {
          const a = j === 10 ? 711 : 773,
            e = j === 10 ? 1 : -1;
          b.add(a, v + 15 * e, 2.7, 32, h + 0.2, 0.02, 0xffd271);
          for (const s of [1, -1])
            b.add(a + 5 * s, v + 5 * e, 3, 15, h + 0.2, 0.02, 0xffd271, 0, -s * e * 0.74);
        }
      }
      for (const a of [x, r]) b.rect(a - 2, y, a + 2, d, 0.04, 1.04, 0xddd1b8, 7);
    } else if (id.startsWith("steps-")) {
      const south = id === "steps-1";
      for (let j = 0; j < 9; j++)
        for (const a of [0, 1]) {
          const [u, v] = south ? [x + a * 36, y + j * 7] : [x + j * 7, y + a * 36];
          b.rect(
            u,
            v,
            u + (south ? 35 : 7),
            v + (south ? 7 : 35),
            0.05,
            0.05 + 0.074 * (a ? 17 - j : j),
            cream,
          );
        }
      b.rect(south ? x : x + 63, south ? y + 63 : y, r, d, 0.06, 0.66, 0xf3d8b5);
    } else {
      b.rect(x, y, r, d, 0.04, 1.32, 0x8d8276);
      b.rect(x + 3, y + 3, r - 3, d - 3, 1.36, 0.04, 0x4c5558);
      for (const j of [0, 1])
        if (id === "lift-0") b.rect(x - 1, y + 9 + j * 16, x + 1, y + 24 + j * 16, 0.05, 1.36, brass);
        else b.rect(cx - 16 + j * 16, y - 1, cx - 1 + j * 16, y + 1, 0.05, 1.36, brass);
    }
  }
  b.zone = "";
  const frame = (box: Box) => b.rect(...box, 0, 1.36, 0x73695e);
  for (const box of columns) {
    frame(box);
    b.rect(...box, 1.05, 0.18, 0xeeac54);
    b.rect(...box, 1.36, 0.05, 0xebe1d5);
  }
  for (const box of [
    [464, 729, 470, 829],
    [464, 853, 470, 995],
    [466, 728, 590, 734],
    [465, 990, 631, 996],
    [610, 878, 616, 944],
    [585, 730, 591, 804],
    [464, 1122, 470, 1132],
    [465, 1121, 542, 1127],
    [464, 1155, 470, 1261],
    [537, 1122, 543, 1261],
    [464, 1256, 541, 1262],
    [829, 367, 835, 809],
  ] as Box[])
    frame(box);
  for (const [x, y, r, d] of [
    [602, 738, 670, 802],
    [83, 1326, 298, 1417],
  ]) {
    line(x, y, r, y, wall, 0.88);
    line(x, y, x, d, wall, 0.88);
    line(r, y, r, d, wall, 0.88);
    line(x, d, r, d, wall, 0.88);
  }
  return b;
}
export function contains(p: Pt, points: Pt[]) {
  let hit = false;
  const [x, y] = p;
  for (const [i, [a, b]] of points.entries()) {
    const [c, d] = points[(i + 1) % points.length];
    if (b > y !== d > y && x < a + ((c - a) * (y - b)) / (d - b)) hit = !hit;
  }
  return hit;
}
export function stiltRooms() {
  const b = new Kit((x, y) => world([x, y]));
  const area = (x: number, y: number) => zones.find((z) => contains([x, y], z.polygon))?.id ?? "";
  const room = buildGround(new ShapeLibrary(), surfaces(mapNames.map(() => new T.Texture())));
  for (const z of zones) {
    b.zone = z.id;
    // Trace the active zone in world space. The four drives share one site
    // mesh, so lift only their outline and keep the continuous asphalt intact.
    for (const [i, [x, y]] of z.polygon.entries()) {
      const [r, d] = z.polygon[(i + 1) % z.polygon.length];
      b.add(
        (x + r) / 2,
        (y + d) / 2,
        Math.hypot(r - x, d - y),
        3.2,
        z.id.startsWith("drive-") ? 0.02 : 0.34,
        0.09,
        0xffcb80,
        11,
        -Math.atan2(d - y, r - x),
      );
    }
    if (z.id.startsWith("drive-")) continue;
    const lawn = z.id.startsWith("tot-lot"),
      ramp = z.id === "entry" || z.id === "exit";
    const dark = [
      "reception",
      "waiting",
      "lobby",
      "lift-lobby",
      "passenger-lift",
      "service-lift",
      "men-1",
      "men-2",
      "men-3",
      "women",
    ].includes(z.id);
    const c = lawn
      ? 0x80964f
      : ramp
        ? 0x85827e
        : dark
          ? 0x413e3a
          : z.id === "indoor-games"
            ? 0xbe855c
            : 0xe3d4c2;
    const coords = (i: number) => [...new Set(z.polygon.map((p) => p[i]))].sort((a, b) => a - b);
    const xs = coords(0),
      ys = coords(1);
    for (let i = 1; i < xs.length; i++)
      for (let j = 1; j < ys.length; j++)
        if (contains([(xs[i - 1] + xs[i]) / 2, (ys[j - 1] + ys[j]) / 2], z.polygon))
          b.rect(
            xs[i - 1],
            ys[j - 1],
            xs[i],
            ys[j],
            -0.08,
            lawn || ramp ? 0.099 : 0.385,
            c,
            lawn ? 8 : z.id === "indoor-games" ? 5 : 4,
          );
  }
  for (const run of lines) {
    for (const span of solids(run)) {
      const box = strip(run, span);
      b.zone = area((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
      b.rect(...box, 0, 1.62, 0xf2e9d9);
      b.rect(...box, 1.62, 0.078, 0x624839);
    }
    for (const g of run.glass) {
      const box = strip(run, g, 3);
      b.zone = area((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
      b.rect(...box, 0.3, 0.76, 0x739395);
      b.rect(...box, 1.06, 0.05, brass);
    }
  }
  b.zone = "";
  for (const box of piers) b.rect(...box, 0, 1.72, wall);
  const m = new T.Matrix4(),
    tint = new T.Color();
  // Reuse source furniture transformations. Avoid duplicating the full-height skin.
  room.traverse((n) => {
    if (!(n instanceof T.InstancedMesh) || n.castShadow) return;
    for (let i = 0; i < n.count; i++) {
      n.getMatrixAt(i, m);
      const e = m.elements;
      const x = origin[0] - e[12] / scale,
        y = origin[1] - e[14] / scale;
      const lane = e[13] > 0.025 && e[13] < 0.035 && e[5] < 0.015;
      if (e[13] + e[5] / 2 <= 0.306 && !lane) continue;
      if (n.instanceColor) n.getColorAt(i, tint);
      else tint.set(0xffffff);
      b.zone = area(x, y);
      const round = n.name === "Round furniture";
      if (e[5] > 0.3 && e[13] < 0.9)
        b.add(x - 2, y - 2, e[0] / scale + 4, e[10] / scale + 4, 0.306, 0.01, 0x99836d, round ? 2 : 0);
      b.add(x, y, e[0] / scale, e[10] / scale, e[13] - e[5] / 2, e[5], tint.getHex(), round ? 2 : 0);
      if (round && e[0] > 1.45) {
        for (let i = 0; i < 8; i++)
          b.add(
            x + 18 * Math.cos((i * Math.PI) / 4),
            y + 18 * Math.sin((i * Math.PI) / 4),
            9,
            9,
            1.1,
            0.028,
            0xd3bfa6,
            2,
          );
        b.add(x, y, 10, 10, 1.11, 0.19, 0x728251, 3);
      }
      if (round && e[13] < 0.75 && e[0] < 0.7)
        b.add(x, y, e[0] / scale, e[10] / scale, e[13] + e[5] / 2, 0.09, cream, 1);
    }
  });
  for (const [x, y] of [
    [546, 597],
    [546, 910],
  ]) {
    b.zone = area(x + 13, y + 10);
    const w = y === 597 ? 73 : 108;
    b.rect(x, y, x + w, y + 73, 0.325, 1.25, 0x8d8276);
    b.rect(x + 4, y + 4, x + w - 4, y + 69, 1.575, 0.04, 0x48595b);
  }
  for (const [x, y] of [
    [327, 340],
    [568, 300],
    [582, 485],
    [80, 142],
    [137, 542],
    [923, 1088],
  ]) {
    b.zone = area(x, y);
    b.add(x, y, 12, 12, 0.32, 0.43, 0xb86940, 2);
    for (let j = 0; j < 8; j++)
      b.add(
        x + 6 * Math.sin(j),
        y + 6 * Math.cos(j),
        9,
        13,
        0.66,
        0.48 + 0.09 * (j % 3),
        j % 2 ? 0x718539 : 0x37623a,
        3,
        j,
      );
  }
  return b;
}
