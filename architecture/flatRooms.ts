// Trace coordinates on the 954-wide export of full.pdf, local to each
// outer rectangle. Ground finishes and loose props follow the supplied crops.
import { Kit, type Pt } from "./kit";
import { floorplates, type FlatId } from "@/data/floorplates";
import layout from "@/data/typical-layout.json";
import { corridor } from "@/data/project";
const walnut = 0x925e43,
  oak = 0xb9825a,
  oakDark = 0x674232,
  cream = 0xfff0d7,
  ivory = 0xfffbef,
  brass = 0xddb578,
  clay = 0xc6734d,
  sage = 0x859574,
  stone = 0xe0cbb2,
  cap = 0x604435;
export function buildFlat(id: FlatId) {
  const w = floorplates[id],
    { rect } = layout.flats[id],
    m = corridor / layout.corridor[2];
  const east = id === "A3" || id === "A4",
    top = id === "A2" || id === "A3",
    a4 = id === "A4";
  const depth = id === "A3" ? 415 : top ? 386 : 381,
    n = top ? 45 : 0;
  const b = new Kit((x, y) => [
    w.x + rect[2] * m * (0.5 - x / 345),
    w.z + rect[3] * m * (0.5 - (y + n) / depth),
  ]);
  b.zone = id;
  let layer = 0;
  const slab = (x: number, y: number, r: number, d: number, c = stone, k = 4) =>
    b.rect(x, y, r, d, layer++ * 0.0005, 0.035, c, k);
  const prop = (
    x: number,
    z: number,
    width: number,
    d: number,
    h: number,
    c: number,
    k = 1,
    y = 0.05,
    r = 0,
  ) => b.add(x, z, width, d, y, h, c, k, r);
  function shade(x: number, z: number, a: number, d: number, c = 0xbba48e) {
    prop(x - 1.1, z - 1.1, a + 3, d + 3, 0.012, c, 0, 0.04);
  }
  function rug(x: number, z: number, a: number, d: number) {
    shade(x, z, a, d);
    prop(x, z, a, d, 0.018, 0xd7c6b2, 1, 0.053);
    prop(x, z, a - 3, d - 3, 0.013, 0xe8daca, 1, 0.071);
  }
  function wall(x: number, y: number, r: number, d: number, glass = false) {
    const wx = y === d,
      t = glass ? 2.1 : 4.6,
      c = glass ? 0x98bac0 : 0xf2e4d2;
    const a = Math.abs(x - r) + (wx ? 0 : t),
      z = Math.abs(y - d) + (wx ? t : 0),
      u = (x + r) / 2,
      v = (y + d) / 2;
    prop(u, v, a + 2, z + 2, 0.015, 0xb29c88, 0, 0.037);
    prop(u, v, a, z, glass ? 0.88 : 1.36, c, 0, 0.04);
    prop(u, v, a + 0.25, z + 0.25, 0.055, glass ? 0x826644 : cap, 0, glass ? 0.92 : 1.4);
    if (glass)
      for (const k of [0.03, 0.5, 0.97]) prop(x + (r - x) * k, y + (d - y) * k, 1.5, 1.5, 1, 0x876446, 0);
  }
  const H = (y: number, ...pairs: number[]) => {
    for (let i = 0; i < pairs.length; i += 2) wall(pairs[i], y, pairs[i + 1], y);
  };
  const V = (x: number, ...pairs: number[]) => {
    for (let i = 0; i < pairs.length; i += 2) wall(x, pairs[i], x, pairs[i + 1]);
  };
  const G = (x: number, y: number, r: number, d: number) => wall(x, y, r, d, true);
  function rail(x: number, y: number, r: number, d: number) {
    const len = Math.hypot(x - r, y - d);
    prop((x + r) / 2, (y + d) / 2, Math.abs(x - r) + 1.3, Math.abs(y - d) + 1.3, 0.064, 0x715844, 0, 0.93);
    for (let j = 0; j <= Math.ceil(len / 12); j++) {
      const t = j / Math.ceil(len / 12);
      prop(x + (r - x) * t, y + (d - y) * t, 0.96, 0.96, 0.92, 0x846e58, 0);
    }
  }
  function join(x: number, z: number, a: number, d: number, h = 1.07) {
    shade(x, z, a, d);
    prop(x, z, a, d, h, walnut, 0);
    const m = Math.ceil(Math.max(a, d) / 16);
    for (let j = 0; j < m; j++)
      prop(
        x + (a > d ? ((j + 0.5) / m - 0.5) * a : 0),
        z + (a > d ? 0 : ((j + 0.5) / m - 0.5) * d),
        a > d ? a / m - 0.6 : a,
        d > a ? d / m - 0.6 : d,
        0.04,
        oak,
        0,
        h + 0.05,
      );
  }
  function plant(x: number, z: number, f = 1) {
    prop(x, z, 10 * f, 10 * f, 0.48 * f, clay, 2);
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4;
      prop(
        x + 4 * f * Math.cos(a),
        z + 4 * f * Math.sin(a),
        5 * f,
        9 * f,
        f * (0.4 + 0.13 * (j % 4)),
        [0x627837, 0x86a34a, 0x456735, 0x456034][j % 4],
        3,
        0.32 * f,
        -a,
      );
    }
  }
  function end(x: number, z: number) {
    prop(x, z, 11, 12, 0.43, walnut);
    prop(x, z, 1.6, 1.6, 0.32, brass, 2, 0.48);
    prop(x, z, 6, 6, 0.19, ivory, 2, 0.72);
    prop(x, z, 3, 3, 0.04, 0xffdc91, 10, 0.91);
  }
  function bed(x: number, z: number, dir: number, accent: number) {
    const horizontal = dir !== 0;
    const part = (a: number, l: number, t: number, d: number, h: number, c: number, y: number, k = 1) =>
      prop(
        x + (horizontal ? a * dir : l),
        z + (horizontal ? l : a),
        horizontal ? t : d,
        horizontal ? d : t,
        h,
        c,
        k,
        y,
      );
    rug(x, z, horizontal ? 64 : 58, horizontal ? 59 : 63);
    part(0, 0, 46, 41, 0.27, walnut, 0.09);
    part(0, 0, 45, 40, 0.21, cream, 0.36);
    part(-5, 0, 33, 41, 0.11, ivory, 0.57);
    part(-14, 0, 13, 41, 0.07, accent, 0.68);
    part(23, 0, 3, 43, 1.03, walnut, 0.05);
    part(21, 0, 2, 40, 0.46, 0xc1a185, 0.59);
    for (const side of [-1, 1]) {
      part(14, side * 10, 10, 17, 0.18, ivory, 0.62);
      part(9, side * 9, 6, 12, 0.18, 0xdcc4a5, 0.67);
      end(horizontal ? x + dir * 18 : x + side * 27, horizontal ? z + side * 27 : z + 18);
    }
  }
  function sofa(x: number, z: number, a: number, back: number, vertical = false) {
    const sub = (u: number, v: number, w: number, d: number, h: number, c: number, y: number) =>
      prop(x + (vertical ? v : u), z + (vertical ? u : v), vertical ? d : w, vertical ? w : d, h, c, 1, y);
    shade(x, z, vertical ? 20 : a, vertical ? a : 20);
    sub(0, 0, a, 19, 0.36, cream, 0.1);
    sub(0, 8 * back, a, 4, 0.72, 0xf4e5ce, 0.13);
    for (const i of [-1, 0, 1]) sub((i * (a - 8)) / 3, -2 * back, (a - 9) / 3, 14, 0.19, ivory, 0.4);
    for (const i of [-1, 1]) {
      sub(i * (a / 2 - 2), 0, 4, 18, 0.59, cream, 0.1);
      sub(i * (a / 2 - 9), 2 * back, 8, 6, 0.27, i > 0 ? sage : clay, 0.6);
    }
  }
  function chair(x: number, z: number, r = 0, c = 0xd1a780) {
    shade(x, z, 12, 12);
    prop(x, z, 14, 14, 0.34, walnut, 2, 0.09);
    prop(x, z, 13, 13, 0.18, cream, 2, 0.42);
    prop(x + 6 * Math.sin(r), z + 6 * Math.cos(r), 12, 3, 0.54, c, 1, 0.37, r);
  }
  function coffee(x: number, z: number) {
    shade(x, z, 25, 12);
    prop(x, z, 20, 10, 0.35, walnut, 1, 0.08);
    prop(x, z, 26, 13, 0.08, stone, 1, 0.42);
    prop(x - 5, z, 7, 5, 0.05, ivory, 0, 0.51);
    prop(x + 5, z, 5, 5, 0.16, clay, 2, 0.51);
  }
  function table(x: number, z: number, side = false) {
    rug(x, z, side ? 74 : 53, side ? 53 : 74);
    prop(x, z, side ? 47 : 17, side ? 17 : 47, 0.65, oakDark, 0, 0.08);
    prop(x, z, side ? 55 : 23, side ? 23 : 55, 0.095, walnut, 1, 0.73);
    for (const i of [-1, 1]) {
      chair(x + (side ? 34 * i : 0), z + (side ? 0 : 34 * i), side ? (i * Math.PI) / 2 : i > 0 ? 0 : Math.PI);
      for (const j of [-1, 0, 1]) {
        chair(
          x + (side ? 17 * j : 17 * i),
          z + (side ? 17 * i : 17 * j),
          side ? (i > 0 ? 0 : Math.PI) : (i * Math.PI) / 2,
        );
        prop(x + (side ? 17 * j : 6 * i), z + (side ? 6 * i : 17 * j), 7, 7, 0.035, ivory, 2, 0.83);
      }
    }
    prop(x, z, 4, 4, 0.29, brass, 2, 0.83);
  }
  function toilet(x: number, z: number, s = 1) {
    prop(x, z, 10, 7, 0.68, ivory, 1);
    prop(x, z + 6 * s, 10, 13, 0.4, ivory, 3);
    prop(x, z + 6 * s, 6, 8, 0.04, 0xacc1bc, 2, 0.415);
  }
  function sink(x: number, z: number) {
    prop(x, z, 13, 10, 0.69, walnut);
    prop(x, z, 13, 10, 0.18, ivory, 1, 0.74);
    prop(x, z, 9, 6, 0.02, 0xc8c1ad, 2, 0.926);
    prop(x, z - 4, 1.4, 1.4, 0.2, brass, 2, 0.93);
  }
  function counter(x: number, z: number, a: number, d: number) {
    join(x, z, a, d, 0.82);
    prop(x, z, a, d, 0.065, ivory, 0, 0.91);
  }
  function hob(x: number, z: number) {
    prop(x, z, 11, 17, 0.04, 0x282324, 0, 0.98);
    for (const i of [-1, 1])
      for (const j of [-1, 1]) prop(x + 2.5 * i, z + 4 * j, 4, 4, 0.025, 0x807975, 2, 1.02);
  }
  function prayer(x: number, z: number) {
    prop(x, z, 12, 30, 0.57, ivory);
    prop(x, z, 10, 27, 0.045, brass, 0, 0.62);
    for (const i of [-1, 0, 1]) prop(x, z + i * 9, 4, 4, 0.21, 0xffc46b, 2, 0.67);
  }
  const endY = depth - n;
  b.rect(0, -n, 345, endY, -0.38, 0.37, 0xe7c8a7);
  slab(0, -n, 345, endY, 0xd0bca4);
  // Inlaid rim follows the apartment plate, with a separate luminous hover response.
  for (const x of [1, 344]) prop(x, (endY - n) / 2, 2, depth, 0.05, brass, 7, 0.04);
  for (const z of [1 - n, endY - 1]) prop(172.5, z, 345, 2, 0.05, brass, 7, 0.04);
  if (top) {
    rail(0, -n, 345, -n);
    plant(19, -26);
    plant(323, -24);
    sofa(116, -24, 50, -1);
    chair(206, -23);
    chair(237, -23);
    prop(222, -23, 10, 10, 0.45, oak, 2);
  }
  if (!east) {
    const lower = top ? 342 : 335,
      back = top ? 284 : 280;
    slab(47, 0, 343, back, 0xeaddca);
    slab(48, 0, 184, 95, 0xc89166, 5);
    slab(213, 0, 342, 95, 0xba825e, 5);
    slab(47, 178, 155, lower, 0xca936a, 5);
    slab(47, 0, 94, 55);
    slab(186, 0, 254, 68);
    slab(47, 181, 105, 230);
    slab(263, back, 310, lower, 0xb98465, 5);
    rail(0, -n, 0, endY);
    rail(0, endY, 345, endY);
    rail(343, lower, 343, endY);
    V(47, 1, 96, 174, 234, 254, lower);
    G(47, 96, 47, 174);
    G(47, 234, 47, 254);
    V(343, -n, 121, 147, lower);
    H(2, 47, 115, 171, 183, 196, 214, 254, 273, 313, 343);
    G(115, 2, 171, 2);
    G(196, 2, 214, 2);
    G(254, 2, 273, 2);
    G(313, 2, 341, 2);
    H(95, 47, 164, 213, 343);
    V(184, 2, 75);
    V(214, 2, 74);
    V(254, 2, 65);
    V(95, 2, 54);
    H(53, 47, 66, 82, 95);
    H(25, 214, 254);
    H(65, 214, 227, 245, 254);
    H(180, 47, 154, 245, 343);
    V(154, 180, 233, 248, lower);
    V(106, 180, 229);
    H(230, 47, 103, 135, 154);
    V(246, 180, 218);
    H(216, 246, 282, 305, 343);
    V(284, 180, 215);
    H(back, 155, 164, 219, 242, 262, 311, 327, 343);
    G(164, back, 219, back);
    V(227, back, top ? endY : endY);
    V(263, back, lower);
    V(310, back + 18, lower);
    H(lower, 47, 69, 123, 155, 263, 289, 309, 343);
    G(69, lower, 123, lower);
    G(289, lower, 309, lower);
    if (!top) V(155, lower, endY);
    bed(159, 37, 1, clay);
    bed(315, 37, 1, 0xc7ae91);
    bed(98, lower - 25, 0, sage);
    join(96, 86, 83, 12);
    join(310, 86, 55, 12);
    join(146, 207, 11, 44);
    join(128, 188, 28, 10);
    join(91, 100, 82, 7, 0.42);
    join(294, 100, 79, 7, 0.42);
    join(147, 286, 7, 45, 0.48);
    toilet(69, 11);
    sink(57, 42);
    toilet(201, 10);
    sink(192, 33);
    toilet(243, 35);
    sink(223, 53);
    toilet(62, 190);
    sink(95, 192);
    toilet(329, lower - 10, -1);
    sink(319, lower - 11);
    rug(103, 139, 95, 63);
    sofa(102, 170, 69, 1);
    chair(141, 126, 1.4);
    chair(141, 148, 1.4);
    coffee(103, 136);
    plant(57, 164, 0.74);
    rug(285, 139, 84, 61);
    sofa(289, 111, 69, -1);
    chair(255, 134, -1.4);
    coffee(293, 139);
    chair(79, 248);
    chair(67, 266);
    prop(69, 255, 9, 9, 0.39, oak, 2);
    prayer(274, 197);
    table(top ? 200 : 192, 228);
    counter(333, 249, 14, 54);
    counter(304, back - 10, 60, 14);
    hob(333, 242);
    prop(301, back - 10, 15, 9, 0.04, 0x919999);
    prop(286, lower - 16, 36, 23, 0.48, oak);
    prop(286, lower - 16, 35, 22, 0.18, ivory, 1, 0.53);
    for (const z of [28, 201]) {
      prop(22, z, 36, 44, 0.32, 0x927864);
      plant(14, z - 9, 1.25);
      plant(29, z + 6, 1.4);
    }
    chair(22, 108);
    chair(22, 150, 3);
    prop(22, 129, 12, 12, 0.4, oak, 2);
    plant(21, 318);
    chair(169, back + 22, -1);
    chair(209, back + 22, 1);
    prop(189, back + 19, 11, 11, 0.35, oak, 2);
    plant(177, endY - 13, 0.8);
    if (!top) {
      chair(84, 357);
      chair(120, 357);
      plant(330, 359);
      plant(27, 355);
    }
  } else {
    const hall = a4 ? 106 : 102,
      split = a4 ? 173 : 191,
      lower = a4 ? 334 : 368;
    slab(2, 0, 298, lower - 47, 0xede1cd);
    slab(2, 0, 149, hall, 0xc59471, 5);
    slab(149, 0, 298, hall, 0xbe8763, 5);
    slab(2, 0, 47, 66);
    slab(149, 0, 199, 65);
    slab(150, 65, 178, hall);
    slab(2, split, 103, lower, 0xc28f69, 5);
    slab(2, split, 54, split + 54);
    slab(183, lower - 79, 246, lower - 33, 0xaa7857, 5);
    rail(345, -n, 345, endY);
    rail(0, endY, 345, endY);
    if (top) rail(0, -n, 0, 0);
    H(2, 1, 28, 43, 48, 84, 218, 266, 298);
    G(28, 2, 43, 2);
    G(48, 2, 84, 2);
    G(218, 2, 266, 2);
    V(2, 1, 140, 162, lower);
    V(298, 1, 122, 171, a4 ? 334 : 299);
    G(298, 122, 298, 171);
    V(47, 2, 67);
    H(65, 2, 25, 40, 47);
    V(149, 2, 86);
    H(65, 149, 179, 196, 199);
    V(199, 2, 87);
    V(178, 65, hall);
    H(hall, 2, 124, 149, 152, 174, 180, 201, 222, 298);
    H(split, 2, 103, 185, 202, 222, 298);
    V(103, split, split + 55, split + 77, lower);
    V(54, split, split + 54);
    H(split + 53, 2, 55, 79, 103);
    H(lower, 2, 60, 86, 103, 183, 199, 222, 246);
    G(60, lower, 86, lower);
    const y = a4 ? 300 : 320;
    H(y, 103, 116, 171, 185);
    G(116, y, 171, y);
    V(183, lower - 78, lower);
    V(246, lower - 71, lower - 51, lower - 34, lower);
    H(lower - 78, 183, 246, 263, 298);
    H(lower - 33, 183, 204, 222, 246);
    V(222, lower - 33, lower);
    V(231, split, split + 36);
    H(split + 36, 185, 246, 268, 298);
    if (a4) {
      V(183, split, split + 82);
      H(211, 183, 222);
      V(183, lower, endY);
      V(298, 251, lower);
    }
    bed(73, 38, -1, clay);
    bed(225, 38, -1, 0xc2a589);
    bed(49, lower - 24, 0, sage);
    join(83, hall - 10, 71, 13);
    join(259, hall - 10, 69, 13);
    join(11, 84, 11, 33);
    join(96, split + 32, 10, 36);
    join(77, split + 9, 38, 11);
    join(75, hall + 5, 113, 6, 0.42);
    join(141, 39, 7, 46, 0.42);
    join(293, 43, 6, 42, 0.4);
    join(96, lower - 48, 7, 48, 0.46);
    toilet(14, 29);
    sink(10, 56);
    toilet(188, 12);
    sink(159, 51);
    toilet(162, 76);
    sink(170, 95);
    toilet(41, split + 12);
    sink(41, split + 45);
    toilet(235, lower - 9, -1);
    sink(212, lower - 9);
    rug(60, 145, 88, 55);
    sofa(55, split - 12, 64, 1);
    coffee(52, 145);
    chair(94, 143, 1.43);
    if (!a4) chair(94, 164, 1.43);
    plant(12, hall + 15, 0.7);
    if (!a4) {
      sofa(238, split - 12, 63, 1);
      rug(238, 148, 89, 54);
      chair(207, 142, -1.44);
      coffee(250, 144);
      table(148, 256);
      join(250, 108, 78, 7, 0.46);
      join(110, 283, 8, 57, 0.62);
      prayer(220, 210);
      counter(290, 262, 13, 58);
      counter(231, 233, 51, 11);
      hob(290, 276);
    } else {
      sofa(169, 250, 65, 1, true);
      rug(142, 245, 57, 96);
      chair(147, 202, 3.1);
      coffee(142, 253);
      table(248, 137, true);
      prayer(215, 191);
      counter(289, 216, 13, 67);
      counter(267, 178, 49, 12);
      counter(288, 295, 14, 63);
      hob(289, 231);
    }
    chair(22, split + 68);
    chair(35, split + 60);
    prop(23, split + 58, 8, 8, 0.39, oak, 2);
    prop(208, lower - 61, 37, 24, 0.49, walnut);
    prop(208, lower - 61, 35, 22, 0.16, ivory, 1, 0.54);
    plant(321, 32);
    plant(319, 203, 1.3);
    plant(327, endY - 22);
    chair(319, 70, 1.4);
    chair(319, 107, 1.4);
    prop(319, 89, 10, 10, 0.42, oak, 2);
    chair(121, y + 20, -0.7);
    chair(163, y + 20, 0.7);
    prop(142, y + 18, 12, 12, 0.47, oak, 2);
    plant(171, y + 9, 0.74);
    if (a4) {
      chair(29, 354);
      chair(74, 354);
      plant(11, 340);
    }
  }
  return b;
}
