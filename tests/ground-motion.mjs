// Verify that a room can be picked on the moving surface independently of the list.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BROWSER_PATH,
  args: ["--disable-webgl"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 920 }, reducedMotion: "no-preference" });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(process.env.SHOWCASE_URL || pathToFileURL(resolve("preview/Serilingampally.html")).href);
  await p.waitForSelector("main[data-ready=true]");
  await p.locator('.level-rail [aria-label="Ground"]').click();
  await p.waitForFunction(() => {
    const el = document.querySelector("#ground-projection");
    return !!el && Number(el.style.opacity) > 0 && Number(el.style.opacity) < 1;
  });
  await p.waitForFunction(() => document.querySelector("#ground-projection").style.opacity === "1");
  await p.waitForTimeout(750);
  const misses = await p.evaluate(() => {
    const missing = [];
    for (const poly of document.querySelectorAll(".zone-footprints polygon[id]")) {
      const b = poly.getBoundingClientRect();
      let hit = false;
      for (let y = 1; y < 20 && !hit; y += 2)
        for (let x = 1; x < 20 && !hit; x += 2) {
          const e = document.elementFromPoint(b.left + (x * b.width) / 20, b.top + (y * b.height) / 20);
          hit = e === poly;
        }
      if (!hit) missing.push(poly.id);
    }
    return missing;
  });
  assert.deepEqual(misses, []);
  console.log("PASS Ground animated to rest and all 31 polygons have exposed hit positions");
  const door = p.locator("#foot-rear-service");
  await door.click();
  await p.locator(".zone-visual img[data-loaded=true]").waitFor();
  assert.ok(p.url().includes("zone=rear-service"));
  await p.keyboard.press("Escape");
  await p.waitForSelector("#ground-projection");
  await p.waitForTimeout(450);
  const matrix = () => p.locator("#ground-projection").evaluate((el) => el.style.transform);
  const before = await matrix();
  await p.locator("#foot-banquet").hover();
  await p.mouse.wheel(0, -150);
  await p.waitForFunction((m) => document.querySelector("#ground-projection").style.transform !== m, before);
  await p.getByRole("button", { name: "Night" }).click();
  await p.waitForSelector("main[data-night=true]");
  await p.mouse.move(2, 2);
  await p.waitForTimeout(680);
  await p.screenshot({ path: "qa/ground6/cached-night.jpg", quality: 91 });
  await p.locator("#foot-dining").click();
  await p.locator(".zone-visual img[data-loaded=true]").waitFor();
  assert.ok(p.url().includes("zone=dining"));
  assert.deepEqual(errors, []);
  console.log("PASS Rear service link, zoom over room, night and dining after zoom");
} finally {
  await browser.close();
}
