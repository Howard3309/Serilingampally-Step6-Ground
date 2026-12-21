import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
  headless: true,
  args: ["--disable-webgl"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 850 },
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 150)));
  await page.goto(process.env.SHOWCASE_URL || pathToFileURL(resolve("preview/Serilingampally.html")).href, {
    timeout: 90000,
  });
  await page.waitForSelector("main[data-ready=true]");
  await page.evaluate(() => {
    window.steps = [];
    const watch = () => {
      const floor = document.querySelector("#floor-projection");
      if (!floor || window.steps.length >= 320) return;
      window.steps.push([floor.style.transform, Number(floor.style.opacity)]);
      if (Number(floor.style.opacity) < 1) requestAnimationFrame(watch);
    };
    document.querySelector('.level-rail [aria-label="Floor 7"]').click();
    requestAnimationFrame(watch);
  });
  await page.waitForFunction(() => document.querySelector("#floor-projection")?.style.opacity === "1");
  const frames = await page.evaluate(() => window.steps);
  assert.ok(new Set(frames.map((f) => f[0])).size >= 3);
  assert.ok(frames.some(([, a]) => a > 0 && a < 1));
  console.log("PASS elapsed-time animation reached full opacity with", frames.length, "sampled frames");
  await page.waitForTimeout(700);
  const initial = await page.locator("#floor-projection").evaluate((e) => e.style.transform);
  const box = await page.locator("#floor-projection [data-flat=A4]").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForSelector("#floor-projection [data-flat=A4][data-active=true]");
  await page.waitForTimeout(360);
  await page.screenshot({ path: "qa/Floating-hover.jpg", quality: 92 });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForSelector("#plan-A4 img[data-loaded=true]");
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "qa/Individual-A4.jpg", quality: 88 });
  await page.keyboard.press("Escape");
  await page.waitForSelector("#showcase", { state: "detached" });
  await page.mouse.move(4, 4);
  await page.waitForFunction(
    (t) => document.getElementById("floor-projection")?.style.transform === t,
    initial,
  );
  await page.click('.level-rail [aria-label="Floor 3"]');
  await page.waitForTimeout(110);
  await page.click('.level-rail [aria-label="Floor 8"]');
  await page.waitForSelector('main[data-level="8"] #floor-projection');
  await page.waitForTimeout(950);
  await page.click(".back-plans");
  await page.click(".model-toggle");
  await page.waitForSelector("#anchor-A1 button");
  await page.keyboard.press("Escape");
  await page.waitForSelector('main[data-level="all"]');
  assert.deepEqual(errors, []);
  console.log("PASS real hover, click, return, interrupted level switch, full plan and tower reset");
} finally {
  await browser.close();
}
