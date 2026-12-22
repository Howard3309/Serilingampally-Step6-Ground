// Compare full-resolution colour buffers, without the app chrome. No registration,
// image warping or exposure adjustment is applied to either image.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { roof } from "../data/project.ts";
import { referenceViews } from "../scene/viewpoints.ts";

const labels = ["Left", "Right", "Core", "Stilt", "Site"];
// Polygon vertices in original image pixels, in label order. Where the
// canopy covers the elevation its silhouette belongs to the entrance.
const polygons = {
  NORTH: [
    [433, 22, 836, 22, 836, 907, 433, 907],
    [900, 54, 1306, 54, 1306, 925, 937, 925, 937, 907, 900, 907],
    [836, 210, 900, 210, 900, 907, 836, 907],
    [259, 904, 940, 904, 940, 920, 1300, 920, 1300, 1079, 259, 1079],
    [0, 1079, 1300, 1079, 1300, 921, 1628, 921, 1628, 1134, 0, 1134],
  ],
  WEST_SIDE: [
    [399, 38, 863, 38, 863, 900, 399, 900],
    [1095, 38, 1541, 38, 1541, 900, 1095, 900],
    [863, 349, 1095, 349, 1095, 900, 863, 900],
    [396, 900, 1536, 900, 1536, 990, 396, 990],
    [0, 990, 1946, 990, 1946, 1092, 0, 1092],
  ],
  NORTH_EAST: [
    [503, 573, 589, 422, 649, 453, 649, 999, 503, 1005],
    [666, 315, 873, 19, 1321, 461, 1321, 994, 985, 948, 874, 948, 666, 992],
    [649, 453, 666, 465, 666, 990, 649, 990],
    [505, 1004, 666, 990, 874, 947, 985, 947, 1324, 990, 1324, 1103, 875, 1127, 505, 1044],
    [0, 1044, 505, 1044, 875, 1127, 1324, 1103, 1694, 1044, 1694, 1188, 0, 1188],
  ],
  NORTH_WEST: [
    [652, 410, 968, 6, 1223, 258, 1223, 886, 950, 857, 652, 894],
    [1260, 378, 1314, 346, 1422, 459, 1422, 910, 1260, 888],
    [1223, 406, 1260, 381, 1260, 888, 1223, 886],
    [507, 897, 955, 850, 1422, 907, 1422, 965, 507, 984],
    [0, 984, 1422, 965, 1948, 966, 1948, 1086, 0, 1086],
  ],
  GATEWAY_VIEW_1: [
    [603, 0, 962, 0, 962, 342, 836, 313, 708, 367, 708, 214, 603, 169],
    [980, 0, 1956, 0, 1956, 76, 980, 340],
    null,
    [216, 403, 497, 165, 688, 201, 715, 366, 835, 310, 980, 336, 1956, 76, 1956, 604, 620, 649, 216, 622],
    [0, 620, 620, 649, 1956, 604, 1956, 1098, 0, 1098],
  ],
  GATEWAY_VIEW_2: [
    [615, 0, 1319, 0, 1319, 350, 1090, 276, 970, 342, 970, 461, 615, 580],
    [1355, 0, 1627, 0, 1627, 462, 1355, 365],
    null,
    [609, 580, 969, 460, 969, 341, 1090, 276, 1709, 494, 1709, 706, 975, 765, 609, 775],
    [0, 775, 975, 765, 1709, 706, 1956, 679, 1956, 1098, 0, 1098],
  ],
};
const param = (key, defaultValue) =>
  process.argv
    .find((v) => v.startsWith("--" + key + "="))
    ?.split("=")
    .slice(1)
    .join("=") ?? defaultValue;
const dest = resolve(param("out", "comparison"));
const input = param("site", "preview/Serilingampally.html");
const keys = param("views", Object.keys(referenceViews).join(",")).split(",");
const reuse = process.argv.includes("--reuse");
mkdirSync(dest, { recursive: true });
const write = (file, bytes) => writeFileSync(resolve(dest, file), bytes);
const json = (file, obj) => write(file, JSON.stringify(obj, null, 2) + "\n");
const load = (key) => loadImage(readFileSync(key));
const fail = [];
let browser;
async function openPage() {
  browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
  const page = await browser.newPage({ viewport: { width: 720, height: 450 } });
  page.on("pageerror", (err) => fail.push(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") fail.push(m.text().slice(0, 300));
  });
  const url = /^https?:/.test(input) ? new URL(input) : pathToFileURL(resolve(input));
  url.search = "?inspect=1&quality=low";
  await page.goto(url.href);
  await page.waitForFunction(
    () => window.tower?.capture && document.querySelector("main[data-ready=true]"),
    null,
    { timeout: 300000 },
  );
  await page.evaluate(() => window.tower.store.getState().setNight(false));
  await page.waitForFunction(() => window.tower.scene.environmentIntensity > 0.05);
  return page;
}
async function capture(page, key, view) {
  const result = await page.evaluate(
    ({ view, near }) => {
      const { capture, gl, camera, scene } = window.tower;
      const {
        position,
        target,
        fov,
        width: w,
        height: h,
        principal: [cx, cy],
      } = view;
      const eye = camera.clone();
      eye.position.set(...position);
      eye.lookAt(...target);
      eye.fov = fov;
      eye.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h);
      scene.traverse((o) => {
        if (o.name === "Railings") o.visible = near;
        if (o.name === "Distant railings") o.visible = !near;
      });
      const frame = capture(eye, w, h);
      return { frame, calls: gl.info.render.calls, error: gl.getContext().getError() };
    },
    { view, near: key.startsWith("GATEWAY") },
  );
  if (result.error || fail.length || !result.frame)
    throw new Error(key + " capture failed " + result.error + fail.join("\n"));
  write(key + ".webp", Buffer.from(result.frame, "base64"));
  return result.calls;
}
// Smooth with a separable binomial filter twice, then suppress non-maxima
// along the strongest Sobel axis. Ignore microtexture, retain slab lines.
function edges(image, w, h) {
  const ctx = createCanvas(w, h).getContext("2d");
  ctx.drawImage(image, 0, 0);
  const rgba = ctx.getImageData(0, 0, w, h).data,
    n = w * h;
  const a = new Float32Array(n),
    b = new Float32Array(n),
    out = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    a[i] = 0.2126 * rgba[4 * i] + 0.7152 * rgba[4 * i + 1] + 0.0722 * rgba[4 * i + 2];
  function blur(src, dst, k) {
    for (let i = 2 * k; i < n - 2 * k; i++)
      dst[i] = (src[i - 2 * k] + 4 * src[i - k] + 6 * src[i] + 4 * src[i + k] + src[i + 2 * k]) / 16;
  }
  for (let j = 0; j < 2; j++) {
    blur(a, b, 1);
    blur(b, a, w);
  }
  const axis = new Int32Array(n);
  for (let i = w + 1; i < n - w - 1; i++) {
    const x = a[i - w + 1] + 2 * a[i + 1] + a[i + w + 1] - a[i - w - 1] - 2 * a[i - 1] - a[i + w - 1];
    const y = a[i + w - 1] + 2 * a[i + w] + a[i + w + 1] - a[i - w - 1] - 2 * a[i - w] - a[i - w + 1];
    b[i] = x * x + y * y;
    axis[i] =
      Math.abs(x) > 2.414 * Math.abs(y)
        ? 1
        : Math.abs(y) > 2.414 * Math.abs(x)
          ? w
          : x * y > 0
            ? w + 1
            : w - 1;
  }
  for (let y = 7; y < h - 7; y++)
    for (let i = y * w + 7; i < (y + 1) * w - 7; i++) {
      if (b[i] > 88 ** 2 && b[i] >= b[i - axis[i]] && b[i] > b[i + axis[i]]) out[i] = 1;
    }
  return out;
}
// Two-pass chamfer distance in pixels. Score both missing and surplus edges.
function distance(src, w, h) {
  const d = Float32Array.from(src, (v) => (v ? 0 : 1e4)),
    r = Math.SQRT2;
  for (let y = 1; y < h - 1; y++)
    for (let i = w * y + 1; i < w * (y + 1) - 1; i++)
      d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + r, d[i - w + 1] + r);
  for (let y = h - 2; y > 0; y--)
    for (let i = w * (y + 1) - 2; i > w * y; i--)
      d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w - 1] + r, d[i + w + 1] + r);
  return d;
}
function compare(key, ref, model, w, h) {
  if ([ref, model].some((im) => im.width !== w || im.height !== h))
    throw new Error("Wrong resolution for " + key);
  const pair = createCanvas(w * 2, h),
    p = pair.getContext("2d");
  p.drawImage(ref, 0, 0);
  p.drawImage(model, w, 0);
  write(key + "-pair.jpg", pair.toBuffer("image/jpeg", 94));
  const single = createCanvas(w, h),
    s = single.getContext("2d");
  s.drawImage(ref, 0, 0);
  s.globalAlpha = 0.5;
  s.drawImage(model, 0, 0);
  s.globalAlpha = 1;
  write(key + "-overlay.png", single.toBuffer("image/png"));
  const a = edges(ref, w, h),
    b = edges(model, w, h),
    da = distance(a, w, h),
    db = distance(b, w, h);
  const tolerance = Math.round(0.003 * Math.hypot(w, h));
  const diff = s.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const color =
      a[i] && db[i] > tolerance
        ? [255, 113, 73]
        : b[i] && da[i] > tolerance
          ? [49, 209, 237]
          : a[i] || b[i]
            ? [201, 211, 220]
            : [18, 27, 39];
    diff.data[4 * i] = color[0];
    diff.data[4 * i + 1] = color[1];
    diff.data[4 * i + 2] = color[2];
    diff.data[4 * i + 3] = 255;
  }
  s.putImageData(diff, 0, 0);
  write(key + "-edges.png", single.toBuffer("image/png"));
  const regions = {};
  for (const [j, poly] of polygons[key].entries()) {
    if (!poly) {
      regions[labels[j]] = null;
      continue;
    }
    s.clearRect(0, 0, w, h);
    s.beginPath();
    for (let k = 0; k < poly.length; k += 2) s.lineTo(poly[k], poly[k + 1]);
    s.closePath();
    s.fill();
    const mask = s.getImageData(0, 0, w, h).data;
    let refCount = 0,
      modelCount = 0,
      matchedRef = 0,
      matchedModel = 0;
    for (let i = 0; i < w * h; i++)
      if (mask[i * 4 + 3] > 127) {
        if (a[i]) {
          refCount++;
          if (db[i] <= tolerance) matchedRef++;
        }
        if (b[i]) {
          modelCount++;
          if (da[i] <= tolerance) matchedModel++;
        }
      }
    const precision = matchedModel / Math.max(1, modelCount),
      recall = matchedRef / Math.max(1, refCount);
    const score = +((200 * precision * recall) / (precision + recall || 1)).toFixed(1);
    regions[labels[j]] = { score, precision, recall, modelCount, refCount };
  }
  return { regions, tolerance };
}
const table = [],
  report = {};
try {
  const page = reuse ? null : await openPage();
  for (const key of keys) {
    const source = referenceViews[key];
    const view = source && {
      ...source,
      fov: (2 * Math.atan((Math.tan((source.fov * Math.PI) / 360) * roof) / 38.41) * 180) / Math.PI,
    };
    if (!view) throw new Error("Unknown preset " + key);
    const calls = page
      ? await capture(page, key, view)
      : JSON.parse(readFileSync(resolve(dest, key + ".json"))).calls;
    const [ref, model] = await Promise.all([
      load("public/reference/" + key + ".webp"),
      load(resolve(dest, key + ".webp")),
    ]);
    const { regions, tolerance } = compare(key, ref, model, view.width, view.height);
    report[key] = { view, regions, tolerance, calls, masks: polygons[key] };
    json(key + ".json", report[key]);
    table.push({
      View: key,
      ...Object.fromEntries(labels.map((k) => [k, regions[k]?.score ?? "N/A"])),
      Calls: calls,
    });
    console.log(key, table.at(-1));
  }
  console.table(table);
  json("scores.json", report);
  write(
    "scores.csv",
    [Object.keys(table[0]), ...table.map(Object.values)].map((row) => row.join(",")).join("\n") + "\n",
  );
} finally {
  await browser?.close();
}
