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
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60000);
  await page.goto(
    pathToFileURL(resolve("preview/Serilingampally.html")).href + "?level=ground&zone=banquet&shot=3",
  );
  const canvas = page.locator("main[data-ready=true] canvas[data-renderer=cached]");
  await canvas.waitFor({ state: "attached" });

  await page.locator(".photo-surface img[data-loaded=true]").waitFor();
  assert.match(await page.locator("#view-status").textContent(), /Ground, Banquet hall, photo 3/);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator("#ground-projection").waitFor();
  assert.equal(await canvas.isVisible(), true);
  await page.locator('.level-rail [aria-label="Basement 01"]').click();
  await canvas.waitFor({ state: "visible" });
  await page.locator(".parking-card .open-drawing:not(.parking-photo)").click();
  await page.locator(".drawing-sheet img[data-loaded=true]").waitFor();
  await page.keyboard.press("Escape");
  await page.locator('.level-rail [aria-label="Floor 7"]').click();
  await page.locator("#anchor-A3 button").click();
  await page.locator(".plan-paper img[data-loaded=true]").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS • cached orbit, offline banquet deep link, parking and residential plans");
} finally {
  await browser.close();
}
