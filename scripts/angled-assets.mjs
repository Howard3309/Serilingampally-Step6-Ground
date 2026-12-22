// Presentation cutouts are derived once, never resized or re-lit in the browser asset pipeline.
// Use the original PNG exports (standard 1402 x 1122 reference grid, mastered at 4096).
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const dir = "public/flats/angled";
mkdirSync(dir, { recursive: true });
const sources = process.argv[2] ?? "incoming/angled";
const edges = {
  A1: "153,98 1196,98 1269,1065 1266,1079 103,1079 103,1058",
  A2: "140,71 685,71 735,62 797,68 832,65 854,70 903,64 937,71 1260,71 1318,1097 1316,1112 98,1112 94,1082",
  A3: "180,56 1222,56 1308,1094 1306,1108 145,1106 143,1074",
  A4: "162,67 1062,67 1062,78 1203,78 1295,1060 1292,1079 112,1079 109,1056",
  ground: "40,506 683,51 1159,387 1159,400 561,822 413,734 162,573 40,518",
};
for (const [id, points] of Object.entries(edges)) {
  const common = id === "ground";
  const src = common
    ? join(
        "incoming/site",
        readdirSync("incoming/site").find((f) => f.startsWith("01_Cutaway")),
      )
    : join(sources, "Flat-" + id + "-45deg-4K.png");
  const { width, height } = await sharp(src).metadata();
  if (width !== 4096 || height !== (common ? 2982 : 3278)) throw Error("Check cutout registration: " + src);
  const mask = Buffer.from(
    `<svg width="${width}" height="${height}" viewBox="0 0 ${common ? "1200 874" : "1402 1122"}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><polygon points="${points}" fill="white"/></svg>`,
  );
  const { data, info } = await sharp(src)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (const w of [1440, 4096]) {
    const out = join(dir, id + "-" + w + ".webp");
    const file = await sharp(data, { raw: info }).resize(w).webp({ quality: 93, effort: 5 }).toFile(out);
    console.log(out, file.width, file.height, file.size);
  }
}
