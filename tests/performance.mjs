// Compare production offline builds in a single browser process. No CDP
// roundtrip in the measured loop and no extra scene renders for timing.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const width = Number(process.env.BENCH_WIDTH || 1280);
const frames = Number(process.env.BENCH_FRAMES || 120);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
async function run(filename) {
  const page = await browser.newPage({
    viewport: { width, height: Math.round(width * 0.625) },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message.slice(0, 300)));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 300));
  });
  const url = pathToFileURL(resolve(filename));
  url.search = "?stats=1&inspect=1";
  if (process.env.QUALITY) url.searchParams.set("quality", process.env.QUALITY);
  await page.goto(url.href, { timeout: 120000 });
  await page.waitForFunction(() => window.tower && document.querySelector("main[data-ready=true]"), null, {
    timeout: 180000,
  });
  const sample = await page.evaluate(async (count) => {
    const { gl, camera, invalidate, quality } = window.tower;
    const ctx = gl.getContext();
    const ext = ctx.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "WebGL";
    const pixel = new Uint8Array(4);
    // Synchronise only at the boundaries of the timed sequence.
    const flush = () => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel);
    const step = () => {
      invalidate();
      return new Promise((resolve) => requestAnimationFrame(resolve));
    };
    await step();
    await step();
    flush();
    const rest = gl.info.render.calls;
    const home = camera.position.clone(),
      axis = home.clone().set(0, 1, 0);
    const orbit = async (a) => {
      camera.position.copy(home).applyAxisAngle(axis, a);
      await step();
    };
    for (let i = 0; i < 8; i++) await orbit(0.012 * (i - 7));
    flush();
    let calls = 0,
      scale = 0;
    const start = performance.now();
    for (let i = 1; i <= count; i++) {
      await orbit((0.92 * i) / count);
      calls += gl.info.render.calls;
      scale += gl.getPixelRatio();
    }
    flush();
    const seconds = (performance.now() - start) / 1000;
    if (ctx.isContextLost()) throw new Error("WebGL context lost");
    return {
      renderer,
      quality: quality ?? "original",
      frames: count,
      rest,
      orbitCalls: calls / count,
      meanDpr: scale / count,
      fps: count / seconds,
    };
  }, frames);
  await page.close();
  assert.deepEqual(errors, []);
  assert.ok(sample.rest > 0 && sample.fps > 0);
  console.log(filename, sample);
  return sample;
}
try {
  const before = process.env.BASELINE_PREVIEW && (await run(process.env.BASELINE_PREVIEW));
  const after = await run("preview/Serilingampally.html");
  if (before) {
    assert.equal(before.renderer, after.renderer);
    const change = (a, b) => Math.round(1000 * (b / a - 1)) / 10;
    console.log("Change (%)", {
      rest: change(before.rest, after.rest),
      orbitCalls: change(before.orbitCalls, after.orbitCalls),
      fps: change(before.fps, after.fps),
    });
    assert.ok(
      after.rest <= 1.1 * before.rest && after.orbitCalls <= 1.1 * before.orbitCalls,
      "Draw-call budget exceeded",
    );
    assert.ok(after.fps >= 0.9 * before.fps, "Active frame rate fell more than 10%");
  }
} finally {
  await browser.close();
}
