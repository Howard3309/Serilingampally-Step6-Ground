// Capture every primary room on the real production routes for manual comparison.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { zones } from "../data/common.ts";
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
  headless: true,
  args: ["--disable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
page.setDefaultTimeout(45000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 130)));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
const url = process.env.SHOWCASE_URL || "http://127.0.0.1:3100/";
mkdirSync("qa/spaces", { recursive: true });
try {
  await page.goto(url + "?level=ground");
  await page.locator(".back-plans").click();
  await page.locator(".ground-picture img[data-loaded=true]").waitFor();
  for (const z of zones.filter((z) => z.hotspots.length)) {
    await page.locator('.directory [data-zone="' + z.id + '"]').click();
    await page.locator(".zone-visual img[data-loaded=true]").waitFor();
    await page.waitForFunction(() =>
      [".zone-visual img", ".showcase.shared"].every(
        (s) => getComputedStyle(document.querySelector(s)).opacity === "1",
      ),
    );
    await page.mouse.move(3, 3);
    await page.waitForTimeout(250);
    assert.equal(await page.locator(".zone-visual img").getAttribute("alt"), z.hotspots[0].title);
    if (z.id === "kitchen") await page.screenshot({ path: "qa/Kitchen.png" });
    await page.screenshot({ path: "qa/spaces/" + z.id + ".jpg", quality: 87 });
    console.log("PASS", z.id, z.hotspots[0].title);
    await page.keyboard.press("Escape");
    await page.locator(".ground-picture").waitFor();
  }
  for (const floor of ["Basement 01", "Basement 02"]) {
    await page.locator('.level-rail [aria-label="' + floor + '"]').click();
    await page.locator(".parking-photo").click();
    await page.locator(".photo-surface img[data-loaded=true]").waitFor();
    await page.waitForTimeout(600);
    if (floor === "Basement 01") await page.screenshot({ path: "qa/spaces/parking.jpg", quality: 88 });
    await page.keyboard.press("Escape");
    await page.locator(".parking-card .open-drawing:not(.parking-photo)").click();
    await page.locator(".drawing-sheet img[data-loaded=true]").waitFor();
    await page.keyboard.press("Escape");
    console.log("PASS", floor, "parking render and drawing");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
