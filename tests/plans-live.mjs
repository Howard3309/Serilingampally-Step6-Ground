import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
const page = await browser.newPage({ viewport: { width: 900, height: 630 }, reducedMotion: "reduce" });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
page.setDefaultTimeout(120000);
const url = (process.env.SHOWCASE_URL || "http://127.0.0.1:3100/") + "?inspect=1&quality=low&level=ground";
const click = (s) => page.locator(s).click();
const wait = (s) => page.locator(s).first().waitFor();
const esc = () => page.keyboard.press("Escape");
try {
  await page.goto(url);
  await page.locator(".back-plans").click();
  await wait(".ground-picture img[data-loaded=true]");
  await page.waitForFunction(() => window.tower?.scene && document.querySelector("main[data-ready=true]"));
  assert.match(await page.locator(".model-toggle").innerText(), /3D view/);
  await page.waitForTimeout(320);
  await page.screenshot({ path: "qa/ground-live.jpg", quality: 88 });
  await click(".open-overhead");
  await wait(".photo-surface img[data-loaded=true]");
  await click('[aria-label="Zoom into photo"]');
  await wait(".photo-area[data-zoomed=true]");
  await esc();
  await click("#foot-kitchen");
  await wait(".zone-visual img[alt=Kitchen][data-loaded=true]");
  await page.waitForTimeout(650);
  await page.screenshot({ path: "qa/Kitchen.png" });
  await esc();
  await click(".directory .open-drawing");
  await wait(".drawing-sheet img[data-loaded=true]");
  await click('.drawing [data-zone="tot-lot-01"]');
  await wait('.zone-visual img[alt*="East courtyard"][data-loaded=true]');
  await esc();
  await wait(".drawing-sheet");
  await esc();
  console.log("PASS WebGL enabled, furnished ground, zoom, kitchen, courtyard and CAD return");
  await click('.level-rail [aria-label="Floor 7"]');
  await wait("#floor-projection");
  await page.waitForFunction(
    () =>
      document.querySelector("#floor-projection")?.style.opacity === "1" &&
      Array.from(document.querySelectorAll("#floor-projection img")).every((i) => i.naturalWidth > 0),
  );
  await page.mouse.move(1, 1);
  await page.waitForFunction(() => {
    const levels = window.tower.scene
      .getObjectByName("Residences")
      .children.filter((n) => n.userData.kind === "floor");
    return (
      levels.length === 10 &&
      levels.every((g) => {
        const n = g.userData.number,
          gap = n > 7 ? 13 + (n - 8) * 1.8 : 0;
        return (
          Math.abs(g.position.y - (6.31 + (n - 1) * 3.21 + gap)) < 0.00001 &&
          g.children[0].material.opacity === (n === 7 ? 1 : 0.15)
        );
      })
    );
  });
  await page.screenshot({ path: "qa/residential-live.jpg", quality: 94 });
  console.log("PASS live furnished floor 7, real lift offsets and opacity on all levels");
  const box = await page.locator("#floor-projection [data-flat=A3] img").boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await wait("#plan-A3 img[data-loaded=true]");
  await click("#plan-A3 .plan-pin:nth-of-type(1)");
  await wait(".photo-surface img[data-loaded=true]");
  await esc();
  await wait("#plan-A3");
  await esc();
  await wait(".flat-mini");
  await click('.level-rail [aria-label="Floor 5"]');
  assert.equal(await page.locator(".flat-mini").count(), 4);
  console.log("PASS WebGL enabled, first-click residential plans, room photos and floor switching");
  await click(".back-plans");
  await wait(".overhead-floor");
  await click(".model-toggle");
  await wait(".marker-anchor");
  await click(".back-plans");
  await wait(".flat-mini");
  await click('.level-rail [aria-label="Ground"]');
  await wait(".zone-footprints #foot-reception");
  await click(".back-plans");
  await wait(".ground-picture img[data-loaded=true]");
  assert.deepEqual(errors, []);
  console.log("PASS WebGL model toggle and return on both levels");
} catch (e) {
  console.error(e, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
