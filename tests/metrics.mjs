// Cold navigations only. LCP stops at first input, so measure a direct plan URL.
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("qa/step7", { recursive: true });
const base = process.env.SHOWCASE_URL || "http://localhost:3100/";
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
const report = { browser: browser.version(), viewport: "1280 x 800, DPR 1", quality: "low", runs: [] };
try {
  for (const [name, query] of [
    ["overview", ""],
    ["floor11", "&level=11"],
    ["plan", "&level=1&flat=A2&view=plan"],
  ]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on("pageerror", (e) => console.error("Page error", e));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 180));
    });
    await page.addInitScript(() => {
      window.paints = [];
      new PerformanceObserver((list) => {
        for (const item of list.getEntries())
          window.paints.push({
            ms: item.startTime,
            element: item.element?.tagName,
            asset: item.url?.split("/").pop() || item.element?.textContent?.slice(0, 32),
          });
      }).observe({ type: "largest-contentful-paint", buffered: true });
      const observer = new MutationObserver(() => {
        if (document.querySelector("main[data-ready=true]")) {
          window.ready = performance.now();
          observer.disconnect();
        }
      });
      observer.observe(document, { subtree: true, attributes: true, childList: true });
    });
    await page.goto(base + "?quality=low&inspect=1" + query, { timeout: 120000 });
    await page.waitForFunction(() => !!window.tower && window.ready, null, { timeout: 120000 });
    if (name === "plan") await page.locator(".plan-paper img[data-loaded=true]").waitFor();
    await page.waitForTimeout(4000);
    // Do not count a slow camera transition as idle rendering on software GPUs.
    await page.waitForFunction(
      () =>
        !window.tower.moving &&
        window.tower.scene.getObjectByName("Residences").children.every((g) => {
          const level = window.tower.store.getState().selectedFloor;
          return !level || g.userData.kind !== "terrace" || g.children[0].material.opacity === 0.15;
        }),
      null,
      { timeout: 120000 },
    );
    await page.waitForTimeout(900);
    const sample = await page.evaluate(() => {
      const { gl, scene } = window.tower;
      const ctx = gl.getContext(),
        dbg = ctx.getExtension("WEBGL_debug_renderer_info");
      const resources = performance
        .getEntriesByType("resource")
        .filter((e) => e.name.split("?")[0].endsWith(".js"));
      return {
        renderer: dbg ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "WebGL",
        lcp: window.paints.at(-1),
        readyMs: Math.round(window.ready),
        jsEncodedBytes: resources.reduce((n, e) => n + e.encodedBodySize, 0),
        jsDecodedBytes: resources.reduce((n, e) => n + e.decodedBodySize, 0),
        jsFiles: resources.length,
        lastRenderedFrameCalls: gl.info.render.calls,
        frame: gl.info.render.frame,
        model: scene.getObjectByName("Residences").children.map((l) => l.name),
      };
    });
    await page.waitForTimeout(1800);
    const idleFrames = (await page.evaluate(() => window.tower.gl.info.render.frame)) - sample.frame;
    console.log(name, sample, idleFrames);
    report.runs.push({ name, ...sample, idleFrames });
    await page.screenshot({ path: "qa/step7/load-" + name + ".png" });
    await page.close();
  }
  writeFileSync("qa/step7/metrics.json", JSON.stringify(report, null, 2) + "\n");
  assert.ok(report.runs.every((r) => r.idleFrames === 0));
} finally {
  await browser.close();
}
