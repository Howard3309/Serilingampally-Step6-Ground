import { readdir, mkdir, readFile, writeFile, rm, access, rename } from "node:fs/promises";
import { join, basename, extname } from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const room =
  /washroom|cutaway|overview|aerial|reception|waiting|banquet|office|games|courtyard|parking|basement|lobby|entrance|stage|ramp|coworking|multipurpose|drawing|living|dining|kitchen|balcony|bedroom|bed room|master|guest|children|kid|study|office|bath|toilet|puja|pooja|prayer|powder|terrace|outdoor|utility|entrance|lounge|foyer|closet|dress|family|hall|store|media|patio|garden|laundry|corridor|suite|room/i;
const json = (value) => JSON.stringify(value, null, 2) + "\n";
async function readJSON(file) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (e) {
    if (e.code === "ENOENT") return {};
    throw e;
  }
}
async function scan(folder) {
  const files = [];
  for (const e of await readdir(folder, { withFileTypes: true }).catch((err) => {
    if (err.code === "ENOENT") return [];
    throw err;
  })) {
    if (/^(\.|__MACOSX$|guides?$)/i.test(e.name)) continue;
    const path = join(folder, e.name);
    if (e.isDirectory()) files.push(...(await scan(path)));
    if (!e.isFile() || !/[.](jpe?g|png|webp|avif)$/i.test(e.name)) continue;
    const m = await sharp(path).metadata();
    const { width: w, height: h } = m.autoOrient ?? m;
    const name = basename(path, extname(path));
    files.push({ path, name, w, h, named: /plan|layout|floor/i.test(name) });
  }
  return files.sort((a, b) => natural.compare(a.name, b.name) || natural.compare(a.path, b.path));
}
async function convert(input, dir) {
  const src = dir.slice("public".length);
  const key = createHash("sha256")
    .update("v1")
    .update(await readFile(input.path))
    .digest("hex")
    .slice(0, 14);
  const stem = src + "-" + key;
  const work = [];
  for (const size of [24, 320, 640, 1280, 2048]) {
    for (const format of size < 640 ? ["webp"] : ["webp", "avif"]) {
      const file = "public" + stem + "-" + size + "." + format;
      work.push(file);
      if (
        await access(file).then(
          () => true,
          () => false,
        )
      )
        continue;
      let img = sharp(input.path).rotate().resize({ width: size });
      if (size === 24) img = img.blur(1);
      const out =
        format === "webp"
          ? img.webp({ quality: size === 320 ? 78 : 86 })
          : img.avif({ quality: 61, effort: 3 });
      await out.toFile(file + ".tmp");
      await rename(file + ".tmp", file);
    }
  }
  return { src: stem + "-2048.webp", thumb: stem + "-320.webp", work };
}
await mkdir("data/flats", { recursive: true });
for (const id of ["a1", "a2", "a3", "a4", "common", "basement", "site"]) {
  const root = "public/flats/" + id;
  await mkdir(root, { recursive: true });
  const files = await scan(join("incoming", id.toUpperCase()));
  if (!files.length) files.push(...(await scan(join("incoming", id))));
  const plan = files
    .filter((f) => f.named || f.h >= f.w * 0.9)
    .sort((a, b) => Number(b.named) - Number(a.named) || b.w * b.h - a.w * a.h)[0];
  const points = await readJSON("data/flats/" + id + ".hotspots.json");
  const data = { plan: null, shots: [] },
    keep = new Set();
  if (plan) {
    const result = await convert(plan, root + "/plan");
    data.plan = { src: result.src, w: plan.w, h: plan.h };
    result.work.forEach((f) => keep.add(f));
    for (const [i, photo] of files.filter((f) => f !== plan).entries()) {
      const shot = id + "-" + (i + 1);
      const name = photo.name
        .replace(/^(?:flat[._ -]*)?a[1-4][._ -]*/i, "")
        .replace(/^\d+[._ -]*/, "")
        .replace(/[_-]+/g, " ")
        .trim()
        .replace(/childrens/gi, "Children’s");
      const title = room.test(name) ? name : "Interior " + (i + 1);
      if (!room.test(name)) console.warn(id, photo.name, "→", title);
      const { src, thumb, work } = await convert(photo, root + "/" + shot);
      work.forEach((f) => keep.add(f));
      const pos = points[shot] ?? {
        x: 0.25 + 0.25 * (i % 3),
        y: 0.2 + 0.6 * (Math.floor(i / 3) / Math.max(1, Math.ceil((files.length - 1) / 3) - 1)),
        lookAngleDeg: 0,
      };
      const { x, y, lookAngleDeg } = pos;
      if (![x, y, lookAngleDeg].every(Number.isFinite) || Math.min(x, y) < 0 || Math.max(x, y) > 1)
        throw new Error("Invalid hotspot " + shot);
      data.shots.push({ id: shot, title, room: title, src, thumb, x, y, lookAngleDeg });
    }
  }
  await writeFile("data/flats/" + id + ".generated.json", json(data));
  for (const previous of await readdir(root)) {
    if (
      /^(plan|(a[1-4]|common|basement|site)-\d+)-[a-f0-9]{14}-\d+\.(avif|webp)$/.test(previous) &&
      !keep.has(root + "/" + previous)
    )
      await rm(join(root, previous));
  }
  console.log(
    id.toUpperCase(),
    plan?.name ?? "Interiors coming soon",
    data.shots.length,
    "photos,",
    keep.size,
    "derivatives",
  );
}
