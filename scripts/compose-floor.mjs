// Registration on the 1300-unit PDF sheet used in data/project.ts.
// All cells share ONE origin. No mirroring, recolouring or redrawing apartments.
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
const layout = JSON.parse(fs.readFileSync("data/typical-layout.json", "utf8"));
const [x, y, w, h] = layout.bounds;
const dest = "public/flats/typical";
fs.mkdirSync(dest, { recursive: true });
const svg = (art, width, height, box) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}" preserveAspectRatio="none">${art}</svg>`,
  );
const rect = (x, y, w, h, fill, a = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" opacity="${a}"/>`;
const line = (x, y, X, Y, c, t = 0.6) => `<path d="M${x} ${y}L${X} ${Y}" stroke="${c}" stroke-width="${t}"/>`;
const text = (x, y, s, label, c = "#45382b", ff = "DejaVu Sans") =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="${ff}" font-size="${s}" fill="${c}">${label}</text>`;
function gradient(id, stops, vertical = false) {
  return `<linearGradient id="${id}" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`;
}
const defs = `<defs>
${gradient("slab", ["#b7a491", "#ddcdbb", "#e9dfd1", "#f2eade", "#e2d9cb", "#cbbfae", "#bca994"])}
${gradient("bronze", ["#574132", "#dab07b", "#f8edc8", "#a47e57", "#745237"])}
${gradient("step", ["#947c66", "#c9b49e", "#e6d9c4", "#ecdfcf", "#efe6d7", "#f6edde"])}
${gradient("shade", ["#635041", "#a4998d", "#ddcebb", "#f4e8d7"], true)}
${gradient("cabin", ["#776453", "#907b68", "#a28c76", "#b9a58c", "#cfbcaa"], true)}
${gradient("metal", ["#50473c", "#cabba2", "#958369", "#f5f0e5", "#ae9784", "#69533f"])}
<pattern id="tile" width="42.3" height="42.3" x="586.46" y="376" patternUnits="userSpaceOnUse">
<path d="M0 42V0H43" fill="none" stroke="#886f58" stroke-width=".55" opacity=".52"/>
<path d="M0 27Q9 26 12 21T28 19L37 11 43 11M12 21L18 18 20 14" fill="none" stroke="#9f8775" opacity=".16" stroke-width=".36"/></pattern>
</defs>`;
const cap = "#635245",
  edge = "#b08c60";
function stair(x, y, width, depth, rot = 0) {
  const a = (depth - 3.1) / 2,
    flight = width - 46.4;
  let t = rect(0, 0, width, depth, "#e7dac6") + rect(0, 0, width, depth, "url(#tile)");
  for (const side of [0, 1]) {
    const v = side * (a + 3.1);
    for (let i = 0; i < 8; i++) {
      const u = (flight * i) / 8,
        d = flight / 8;
      t +=
        rect(u, v, d + 0.03, a, "url(#step)") +
        rect(u, v, d + 0.1, a, "#36271b", (0.12 + 0.52 * (side ? 1 : -1) * (1 - i / 8) + 0.52) * 0.52);
      t += line(u + d - 0.6, v, u + d - 0.6, v + a, "#f8f0df", 0.62);
    }
  }
  t += rect(0, 0, width, 12, "url(#shade)", 0.44) + rect(0, depth - 11, width, 11, "url(#shade)", 0.24);
  t += rect(0, a, flight, 3.1, cap) + line(1, a + 1.4, flight - 1, a + 1.4, "#e0bc85", 1.15);
  t += line(flight, 0, flight, depth, "#a89276", 0.66);
  for (const v of [2, depth - 2]) {
    t += line(0, v, flight, v, edge, 1.15) + line(0, v + 0.52, flight, v + 0.52, "#e9ce95", 0.45);
    for (let i = 0; i <= 4; i++) t += rect(0.4 + (i * (flight - 2)) / 4, v - 0.86, 1.78, 1.78, cap);
  }
  return `<g transform="translate(${x},${y}) rotate(${rot})">${t}</g>`;
}
function lift({ rect: [x, y, w, h], opening: [a, b], side }, title) {
  const west = side === "west";
  const u = x + 7.08,
    v = west ? y : y + 7.08,
    d = h - 7.08;
  let t = rect(x, y, w, h, cap) + rect(u, v, w - 14.16, d, "url(#cabin)");
  t += `<rect x="${u + 2.1}" y="${v + 2.1}" width="${w - 18.36}" height="${d - 4.2}" stroke="#e8d1ac" stroke-width=".8" fill="none"/>`;
  t += west
    ? rect(x, a, 7.08, b - a, "url(#metal)") + line(x, (a + b) / 2, u, (a + b) / 2, cap, 0.7)
    : `<g transform="translate(${b},${y}) rotate(90)">${rect(0, 0, 7.08, b - a, "url(#metal)")}${line(0, (b - a) / 2, 7.08, (b - a) / 2, cap, 0.7)}</g>`;
  return (
    t +
    text(x + w / 2, v + d / 2 - 1, west ? 7.4 : 8.4, title, "#fff8ed") +
    text(x + w / 2, v + d / 2 + 9, 8.4, "LIFT", "#fff8ed")
  );
}
function core() {
  const [x, y, w, h] = layout.corridor;
  let t =
    defs +
    rect(x - 0.24, y, w + 0.48, h, "url(#slab)") +
    rect(668, 770.47, 75.47, 233.87, "#e0d4c3") +
    rect(738, 910.74, 38.24, 86.52, "#e0d4c3");
  t +=
    rect(x, y, w, h, "url(#tile)") +
    rect(675.56, 770.47, 67.91, 233.87, "url(#tile)") +
    rect(743.47, 910.74, 32.77, 86.52, "url(#tile)");
  t +=
    rect(x, y, w, 7.07, cap) +
    rect(x, y + 7, w, 27, "url(#shade)", 0.37) +
    rect(x + 1, y + 1, w - 2, 1.2, "#b5966d");
  t += rect(574.88, 709.65, 7.08, 355.52, cap) + rect(576, 709.65, 1, 355.52, edge);
  t += rect(743.47, 777.29, 7.08, 26.0, cap) + rect(776.24, 910.74, 7.08, 86.52, cap);
  for (const [a, b] of [[376.93, 1308.74]]) t += line(x + 5, a, x + 5, b, edge, 0.8);
  for (const [a, b] of [
    [376.93, 777.29],
    [997.26, 1308.74],
  ])
    t += line(x + w - 5, a, x + w - 5, b, edge, 0.8);
  t += rect(731.67, 803.25, 129, 107.49, cap) + rect(581.96, 1430.39, 93.6, 7.08, cap);
  const [e, s] = layout.stairs;
  t += stair(...e) + stair(s[0] + s[2], s[1], s[3], s[2], 90);
  t += lift(layout.passenger, "PASSENGER") + lift(layout.service, "SERVICE");
  for (const cy of [550, 1164])
    t += `<g transform="translate(630,${cy}) rotate(-90)">${text(0, 2, 10.5, "10′-0″ WIDE CORRIDOR")}</g>`;
  return t;
}
const H = 4096,
  W = 3072,
  k = (H * 0.936) / h,
  ox = (W - k * w) / 2,
  oy = (H - k * h) / 2;
const px = (u) => Math.round(ox + (u - x) * k),
  py = (v) => Math.round(oy + (v - y) * k);
const parts = [];
const coreBuf = await sharp(svg(core(), px(x + w) - px(x), py(y + h) - py(y), layout.bounds.join(" ")))
  .png()
  .toBuffer();
parts.push({ input: coreBuf, left: px(x), top: py(y) });
await sharp(coreBuf)
  .webp({ quality: 96, alphaQuality: 100 })
  .toFile(dest + "/passage.webp");
let notes = "";
for (const [
  id,
  {
    rect: [u, v, d, g],
    crop: [a, b, c, e],
  },
] of Object.entries(layout.flats)) {
  const stem = "Flat_" + id + "_4K";
  const source = process.env.PLAN_MASTERS
    ? path.join(process.env.PLAN_MASTERS, stem + ".png")
    : "incoming/" + id + "/" + stem + ".webp";
  const im = sharp(source),
    { width, height } = await im.metadata(),
    fx = (n) => Math.round((n * width) / 2880),
    fy = (n) => Math.round((n * height) / 4320);
  const left = px(u),
    top = py(v);
  const input = await im
    .extract({ left: fx(a), top: fy(b), width: fx(c) - fx(a), height: fy(e) - fy(b) })
    .resize(px(u + d) - left, py(v + g) - top, { fit: "fill" })
    .png()
    .toBuffer();
  parts.push({ input, left, top });
  await sharp(input)
    .webp({ quality: 94, smartSubsample: true })
    .toFile(dest + "/" + id + ".webp");
  const west = u < 500,
    north = v < 300;
  const cx = west ? u + 83 : u + d - 83,
    cy = north ? v + g + 51 : v - 48;
  notes +=
    line(cx - 76, cy, cx - 49, cy, edge, 1.2) +
    text(cx - 23, cy + 7, 20, id, "#453a31", "DejaVu Serif") +
    line(cx, cy - 9, cx, cy + 9, edge, 0.8) +
    text(cx + 55, cy + 4.5, 13, { A1: "2,788", A2: "2,826", A3: "3,037", A4: "2,790" }[id] + " SFT");
}
const blank = { width: W, height: H, channels: 4, background: "#00000000" };
const plate = await sharp({ create: blank }).composite(parts).png().toBuffer();
const shadow = async (blur, alpha, dy) => {
  const input = await sharp(plate).extractChannel("alpha").blur(blur).linear(alpha, 0).png().toBuffer();
  return {
    input: await sharp({ create: { ...blank, channels: 3, background: "#382c22" } })
      .joinChannel(input)
      .png()
      .toBuffer(),
    top: dy,
    left: 0,
  };
};
const labels = svg(
  `<g transform="translate(${ox},${oy}) scale(${k}) translate(${-x},${-y})">${notes}</g>`,
  W,
  H,
  `0 0 ${W} ${H}`,
);
const output = process.argv[2] || "preview/Serilingampally-Typical-Floor-4K.png";
fs.mkdirSync(path.dirname(output), { recursive: true });
await sharp({ create: { ...blank, background: "#f4f1ea" } })
  .composite([await shadow(38, 0.24, 23), await shadow(7, 0.22, 4), { input: plate }, { input: labels }])
  .removeAlpha()
  .png()
  .toFile(output);
console.log("Registered four residences and shared core", output);
