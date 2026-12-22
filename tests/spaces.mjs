import sharp from "sharp";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
page.setDefaultTimeout(100000);
mkdirSync("qa", { recursive: true });
let errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
const start = (process.env.SHOWCASE_URL || "http://localhost:3100/") + "?inspect=1&quality=low&stats=1";
async function check(text, params = "") {
  await page.waitForFunction((t) => document.querySelector("#view-status")?.textContent === t, text);
  assert.equal(page.url(), start + (params ? "&" + params : ""));
  console.log("PASS", text, page.url());
}
async function snap(name) {
  await page.mouse.move(6, 7);
  await page.waitForTimeout(650);
  await page.screenshot({ path: "qa/" + name + ".png" });
}
const click = (s) => page.locator(s).click();
const esc = () => page.keyboard.press("Escape");
const home = () => check("Tower overview");
try {
  await page.goto(start);
  await page.waitForFunction(() => window.tower && document.querySelector("main[data-ready=true]"));
  await home();
  await click('.level-rail [aria-label="Ground"]');
  await check("Ground, select a zone", "level=ground");
  await page.waitForFunction(
    () => !window.tower.moving && window.tower.scene.getObjectByName("Floor_01").position.y === 6.31 + 13,
  );
  assert.equal(await page.locator(".unit-marker").count(), 0);
  await snap("Ground");
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector(".directory header").getBoundingClientRect().bottom <=
        document.querySelector(".zones-list").getBoundingClientRect().top,
    ),
  );
  await page.locator("#foot-reception").hover();
  assert.match(await page.locator("[role=tooltip]").innerText(), /Reception[\s\S]+258 SQFT/);
  await click("#foot-reception");
  await check("Ground, Reception, render gallery", "level=ground&zone=reception");
  await page.locator(".zone-visual img[data-loaded=true]").waitFor();
  await snap("Reception");
  await click(".zone-visual button");
  await check("Ground, Reception, photo 1, Reception 01", "level=ground&zone=reception&shot=1");
  await page.keyboard.press("ArrowRight");
  await check("Ground, Reception, photo 2, Reception 02", "level=ground&zone=reception&shot=2");
  await snap("Reception-photo");
  await esc();
  await check("Ground, Reception, render gallery", "level=ground&zone=reception");
  await esc();
  await check("Ground, select a zone", "level=ground");
  await click(".directory .open-drawing:not(.room-gallery)");
  await check("Ground, common area plan", "level=ground&view=plan");
  await page.locator(".drawing-sheet img[data-loaded=true]").waitFor();
  await snap("Ground-map");
  await click('.drawing [data-zone="kitchen"]');
  await check("Ground, Kitchen, render gallery", "level=ground&zone=kitchen&view=plan");
  await page.locator(".zone-visual img[data-loaded=true]").waitFor();
  await snap("Kitchen");
  await click(".zone-visual button");
  await check("Ground, Kitchen, photo 1, Kitchen", "level=ground&zone=kitchen&view=plan&shot=1");
  await esc();
  await page.goBack();
  await check("Ground, common area plan", "level=ground&view=plan");
  await esc();
  await check("Ground, select a zone", "level=ground");
  await esc();
  await home();
  for (const [key, label] of [
    ["basement", "Basement 01"],
    ["basement-2", "Basement 02"],
  ]) {
    await click('.level-rail [aria-label="' + label + '"]');
    await check(label + ", parking", "level=" + key);
    await page.waitForFunction(
      (s) =>
        window.tower.scene.getObjectByName("Parking")?.visible &&
        !window.tower.scene.getObjectByName("Site").visible &&
        !window.tower.moving,
      label.replace(" ", "_"),
    );
    await snap(key);
    assert.equal(
      await page.evaluate(
        (s) => window.tower.scene.getObjectByName("Parking").children[0].material.uniforms.fade.value,
        label.replace(" ", "_"),
      ),
      1,
    );
    const patch = await sharp("qa/" + key + ".png")
      .extract({ top: 220, left: 450, width: 360, height: 360 })
      .png()
      .toBuffer();
    const { channels } = await sharp(patch).stats();
    console.log("Cutaway contrast", channels[0].stdev);
    assert.ok(channels[0].stdev > 12, "Cutaway must be visible in the rendered frame");
    await click(".parking-card .open-drawing:not(.parking-photo)");
    await check(label + ", parking plan", "level=" + key + "&view=plan");
    await page.locator(".drawing-sheet img[data-loaded=true]").waitFor();
    await snap(key + "-plan");
    await esc();
    await check(label + ", parking", "level=" + key);
    await esc();
    await home();
  }
  await page.waitForFunction(
    () => window.tower.scene.getObjectByName("Site").visible && !window.tower.moving,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await click(".sheet-trigger");
  await click('dialog [aria-label="Ground"]');
  await check("Ground, select a zone", "level=ground");
  await page.waitForFunction(() => !window.tower.moving);
  await snap("mobile-ground");
  await click(".spaces-toggle");
  await click('.directory [data-zone="banquet"]');
  await check("Ground, Banquet hall, render gallery", "level=ground&zone=banquet");
  await page.locator(".zone-visual img[data-loaded=true]").waitFor();
  await snap("mobile-banquet");
  assert.equal(await page.locator(".zone-thumbs button").count(), 5);
  await click(".zone-view .return-btn");
  await check("Ground, select a zone", "level=ground");
  await click(".spaces-toggle");
  await click(".directory header button");
  await check("Ground, common area plan", "level=ground&view=plan");
  await page.locator(".drawing-sheet img[data-loaded=true]").waitFor();
  await snap("mobile-ground-map");
  await esc();
  await esc();
  await home();
  assert.deepEqual(errors, []);
  console.log("PASS • Ground, zones, map, shared viewer, both basement cutaways and restoration");
} catch (e) {
  console.error(e, errors);
  await page.screenshot({ path: "../spaces-error.png" });
  process.exitCode = 1;
} finally {
  await browser.close();
}
