import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 460, height: 360 }, reducedMotion: "reduce" });
  page.on("pageerror", (e) => console.log(e.message.slice(0, 150)));
  await page.goto(
    (process.env.SHOWCASE_URL || "http://127.0.0.1:3100/") +
      "?quality=low&inspect=1&level=1&flat=A2&view=plan",
  );
  await page.waitForFunction(
    () => document.querySelector(".plan-paper img[data-loaded=true]") && window.tower,
  );
  for (const [width, height] of [
    [460, 360],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    const stage = page.locator(".plan-stage");
    await stage.evaluate((s) => (s.scrollTop = 0));
    for (let i = 0; i < 8; i++) {
      const p = page.locator(".plan-pin").nth(i);
      await p.scrollIntoViewIfNeeded();
      await p.click({ trial: true, timeout: 7000 });
      const box = await p.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
    }
    await stage.evaluate((s) => (s.scrollTop = 0));
    console.log(width, height, "All eight pin hit tests passed");
    if (width === 460) {
      await stage.evaluate((s) => {
        s.scrollTop = (s.scrollHeight - s.clientHeight) * 0.44;
      });
      await page.screenshot({ path: "qa/landscape-compact.png" });
    }
    await page.locator(".plan-pin").nth(1).click();
    await page.waitForFunction(() => document.querySelector(".photo-surface img[data-loaded=true]"));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
  }
} finally {
  await browser.close();
}
