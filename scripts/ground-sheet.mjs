// Registered, north-up drawing using the furnished render as the texture atlas.
// Run with node --import tsx scripts/ground-sheet.mjs [optional full-size.png]
import { createCanvas, loadImage } from "@napi-rs/canvas";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { lines, plot, piers, solids, strip, paper, tableCentres, outline } from "../data/stilt.ts";
const dir = "public/flats/stilt";
mkdirSync(dir, { recursive: true });
const img = await loadImage(await sharp("incoming/site/Plan.webp").png().toBuffer());
const C = createCanvas(2732, 4098),
  c = C.getContext("2d"),
  k = C.width / paper[2],
  f = img.width / 1574;
c.scale(k, k);
c.translate(-paper[0], -paper[1]);
c.imageSmoothingQuality = "high";
const copy = (x, y, w, h, a = x, b = y, m = w, n = h) =>
  c.drawImage(img, (296 + x) * f, (469 + y) * f, w * f, h * f, a, b, m, n);
const box = ([x, y, r, b], color) => {
  c.fillStyle = color;
  c.fillRect(x, y, r - x, b - y);
};
const path = (pts, closed = true) => {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (closed) c.closePath();
};
const clip = (pts, draw) => {
  c.save();
  path(pts);
  c.clip();
  draw();
  c.restore();
};
const stroke = (pts, width, ink, closed = false) => {
  path(pts, closed);
  c.lineWidth = width;
  c.strokeStyle = ink;
  c.stroke();
};
const shade = (x, y, s, color, draw) => {
  c.save();
  c.shadowBlur = s * k;
  c.shadowColor = color;
  c.shadowOffsetX = x * k;
  c.shadowOffsetY = y * k;
  draw();
  c.restore();
};
const ivory = "#fff6df",
  charcoal = "#382f29";
function label(text, x, y, size = 15, color = charcoal, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = color;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = size + 'px "DejaVu Sans", sans-serif';
  c.fillText(text, 0, 0);
  c.restore();
}
function tile(sample, x, y, w, h, i, j) {
  c.save();
  c.translate(x + (i % 2 ? w : 0), y + (j % 2 ? h : 0));
  c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1);
  copy(...sample, 0, 0, w + 0.6, h + 0.6);
  c.restore();
}
function wash(x, y, w, h, dark, light) {
  const g = c.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, dark);
  g.addColorStop(1, light);
  box([x, y, x + w, y + h], g);
}
box([-317, -500, 1303, 1930], "#e5dfd6");
const road = [
  [-317, -500],
  [1303, -500],
  [1303, 1730],
  [1241, 1730],
  [1241, -300],
  [244, -157],
  [-254, -157],
  [-254, 1730],
  [-317, 1730],
];
clip(road, () => {
  copy(-188, 150, 140, 395, -317, -500, 1620, 2230);
  box([-317, -500, 1303, 1730], "#a7a19b95");
});
label("40′ WIDE ROAD", 673, -352, 17, ivory, -0.14);
label("30′ WIDE ROAD", -289, 780, 16, ivory, -Math.PI / 2);
label("30′ WIDE ROAD", 1272, 780, 16, ivory, -Math.PI / 2);
shade(9, -12, 22, "#31292060", () => {
  path(plot);
  c.fillStyle = "#79726b";
  c.fill();
});
clip(plot, () => {
  for (let x = -257; x < 1242; x += 184)
    for (let y = -310; y < 1740; y += 365)
      tile([-198, 140, 137, 338], x, y, 184, 365, (x + 257) / 184, (y + 310) / 365);
  wash(-258, -311, 1500, 2044, "#bba99245", "#8f807435");
  shade(15, -24, 18, "#140f0bc0", () => {
    path(outline);
    c.fillStyle = "#50433a";
    c.fill();
  });
});
for (const pts of [[plot[4], ...plot.slice(5), ...plot.slice(0, 4)]]) {
  shade(4, -6, 5, "#23160fc0", () => stroke(pts, 15, "#776854"));
  stroke(pts, 11, "#ddd0bd");
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i - 1],
      [r, b] = pts[i],
      n = Math.ceil(Math.hypot(r - x, b - y) / 130);
    for (let j = 0; j <= n; j++) {
      const a = x + ((r - x) * j) / n,
        d = y + ((b - y) * j) / n;
      box([a - 6, d - 6, a + 6, d + 6], "#594738");
      box([a - 5, d - 5, a + 5, d + 5], "#e0cfb9");
    }
  }
}
label("8 M WIDE DRIVE WAY", 430, -79, 17, ivory);
label("8 M WIDE DRIVE WAY", 494, 1601, 17, ivory);
label("8 M WIDE DRIVE WAY", -127, 790, 17, ivory, -Math.PI / 2);
label("8 M WIDE DRIVE WAY", 1110, 790, 17, ivory, -Math.PI / 2);
label("MAIN ENTRANCE", 350, 29, 15, ivory);
clip(outline, () => copy(0, 0, 985, 1474, 0, 0, 990, 1480));
for (const y of [64, 74, 84])
  stroke(
    [
      [298, y],
      [405, y],
    ],
    1.3,
    "#8b7864",
  );
function lawn(points, x, y, id, area) {
  clip(points, () => {
    for (let a = 0; a < 981; a += 158)
      for (let b = 593; b < 989; b += 86) {
        tile([149, 842, 130, 64], a, b, 158, 86, a / 158, (b - 593) / 86);
        if ((a / 158) % 2 === 1) box([a, b, a + 158, b + 86], "#d3d77b0c");
      }
    const tint = c.createRadialGradient(x - 46, y + 15, 5, x - 46, y + 15, 223);
    tint.addColorStop(0, "#d5d19711");
    tint.addColorStop(0.7, "#1f380d19");
    tint.addColorStop(1, "#18270b71");
    box([0, 592, 985, 988], tint);
    wash(0, 595, 980, 400, "#acbb6029", "#28402349");
    shade(15, -8, 25, "#0d140aea", () => stroke(points, 7, "#403a2a70", true));
    stroke(points, 2, "#665d46", true);
  });
  label("TOT-LOT AREA-" + id, x, y, 15, ivory);
  label(area + " SQ.YDS", x, y + 20, 12, ivory);
}
lawn(
  [
    [7, 597],
    [439, 597],
    [439, 686],
    [406, 686],
    [406, 798],
    [439, 798],
    [439, 983],
    [7, 983],
  ],
  218,
  776,
  "02",
  184,
);
lawn(
  [
    [619, 597],
    [979, 597],
    [979, 983],
    [654, 983],
    [654, 812],
    [736, 812],
    [736, 704],
    [619, 704],
  ],
  856,
  776,
  "01",
  144,
);
box([309, 598, 376, 621], "#e2cdb1");
stroke(
  [
    [309, 611],
    [376, 611],
  ],
  1,
  "#a99277",
);
function marble(points) {
  clip(points, () => {
    copy(311, 987, 89, 60, 0, 980, 980, 490);
    wash(0, 979, 978, 492, "#eee6db5a", "#fcf6ee77");
    for (let i = 0; i < 975; i += 46)
      stroke(
        [
          [i, 982],
          [i, 1466],
        ],
        0.5,
        "#7b635128",
      );
    for (let i = 985; i < 1468; i += 46)
      stroke(
        [
          [7, i],
          [977, i],
        ],
        0.5,
        "#7b635128",
      );
    shade(8, -14, 18, "#402d1d7d", () => stroke(points, 9, "#8e796863", true));
    for (const [x, y] of [
      [17, 1052],
      [17, 1182],
      [17, 1298],
      [17, 1412],
      [845, 986],
      [904, 986],
      [230, 986],
      [316, 986],
    ]) {
      const g = c.createRadialGradient(x, y, 0, x, y, 125);
      g.addColorStop(0, "#fff8db82");
      g.addColorStop(1, "#fff8db00");
      box([x - 125, y - 125, x + 125, y + 125], g);
    }
  });
}
marble([
  [7, 983],
  [440, 983],
  [440, 1468],
  [7, 1468],
]);
marble([
  [546, 983],
  [978, 983],
  [978, 1118],
  [889, 1118],
  [889, 1201],
  [948, 1201],
  [948, 1285],
  [889, 1285],
  [889, 1349],
  [779, 1349],
  [779, 1468],
  [546, 1468],
]);
for (const [x, y] of tableCentres) {
  shade(5, -7, 7, "#442d1d65", () => {
    c.beginPath();
    c.arc(x, y, 35, 0, Math.PI * 2);
    c.fillStyle = "#aa917d";
    c.fill();
  });
  c.save();
  c.beginPath();
  c.arc(x, y, 42, 0, Math.PI * 2);
  c.clip();
  copy(596, 1009, 84, 84, x - 42, y - 42, 84, 84);
  c.restore();
}
shade(4, -6, 8, "#54342450", () => box([336, 1120, 437, 1321], "#e7d8c5"));
wash(336, 1120, 101, 201, "#f2e5d3", "#ddcbb4");
for (const y of [1116, 1320]) {
  box([336, y, 386, y + 4], "#c7ac90");
  box([336, y, 386, y + 1], "#f8ead3");
}
label("STAGE", 385, 1217, 14);
label("BANQUET HALL", 222, 1217, 17);
label("DINING HALL", 718, 1217, 17);
// Wall tops and glazed openings use exactly the same partitions as the 3D shell.
for (const run of lines) {
  for (const s of solids(run)) shade(1.9, -2.2, 3, "#22170c66", () => box(strip(run, s), "#504037"));
  for (const s of run.glass) {
    box(strip(run, s), "#604f3e");
    box(strip(run, s, 4.3), "#b8cccc");
    box(strip(run, s, 1.5), "#f3f7ee");
  }
}
for (const p of piers) box(p, "#534338");
for (const [a, b, y, sign] of [
  [440, 426, 1030, 1],
  [440, 426, 1069, -1],
  [546, 560, 1030, 1],
  [546, 560, 1069, -1],
  [440, 425, 722, 1],
  [440, 425, 761, -1],
])
  stroke(
    [
      [a, y],
      [b, y + sign * 15],
    ],
    2,
    "#856d50",
  );
box([539, 1379, 550, 1409], "#d9c4ab");
stroke(
  [
    [546, 1379],
    [517, 1379],
  ],
  2.4,
  "#735338",
);
c.beginPath();
c.arc(546, 1379, 29, Math.PI / 2, Math.PI);
c.lineWidth = 0.9;
c.strokeStyle = "#806746";
c.stroke();
label("SERVICE", 494, 1433, 11);
label("N", 488, -426, 16);
box([487, -403, 489, -353], charcoal);
path([
  [480, -382],
  [488, -408],
  [496, -382],
  [488, -389],
]);
c.fillStyle = charcoal;
c.fill();
const out = C.toBuffer("image/png");
if (process.argv[2]) writeFileSync(process.argv[2], out);
for (const n of [24, 320, 640, 1280, 2048]) {
  const s = sharp(out).resize(n);
  await s
    .clone()
    .webp({ quality: 91 })
    .toFile(dir + "/plan-" + n + ".webp");
  if (n >= 640)
    await s
      .clone()
      .avif({ quality: 67, effort: 2 })
      .toFile(dir + "/plan-" + n + ".avif");
}
