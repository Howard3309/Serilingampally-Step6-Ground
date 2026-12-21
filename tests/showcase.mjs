import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { FLOOR_COUNT } from "../data/project.ts";
import assert from "node:assert/strict";
const base = process.env.SHOWCASE_URL || "http://localhost:3100/";
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
mkdirSync("qa", { recursive: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: false });
const failures = [];
page.on("pageerror", (e) => failures.push(e.message));
page.on("response", (r) => {
  if (r.status() >= 400) failures.push(r.status() + " " + r.url());
});
page.setDefaultTimeout(120000);
const shot = async (name) => {
  await page.mouse.move(5, 5);
  await page.waitForTimeout(600);
  await page.screenshot({ path: "qa/" + name + ".png" });
};
const press = (key) => page.keyboard.press(key);
const click = (selector) => page.locator(selector).click();
const ready = () =>
  page.waitForFunction(() => window.tower && document.querySelector("main[data-ready=true]"));
const start = base + "?quality=low&inspect=1&campaign=qa";
const label = (n) => "Floor " + n;
async function check(n, id, i) {
  const live =
    n === undefined
      ? "Tower overview"
      : !id
        ? label(n) + ", select a flat"
        : label(n) + ", Flat " + id + ", " + (i ? "photo " + i + ", " : "furnished plan");
  await page.waitForFunction((s) => document.getElementById("view-status")?.textContent.startsWith(s), live);
  const p = new URL(page.url()).searchParams;
  for (const [k, v] of Object.entries({
    quality: "low",
    inspect: "1",
    campaign: "qa",
    level: n,
    flat: id,
    view: id ? "plan" : undefined,
    shot: i,
  })) {
    assert.equal(p.get(k), v === undefined ? null : String(v), k + " in " + page.url());
  }
  const text = await page.locator("#view-status").textContent();
  if (!i) assert.equal(text, live);
  console.log("OK", text, page.url());
}
async function level(n) {
  await click('.level-rail [aria-label="' + label(n) + '"]');
  await check(n);
  await page.waitForFunction((n) => {
    const { scene, moving } = window.tower,
      groups = scene.getObjectByName("Residences").children.slice(2);
    return (
      !moving &&
      groups.every(
        (g, j) =>
          g.children[0].material.opacity === (j === n ? 1 : 0.15) &&
          Math.abs(
            g.position.y - (j === 0 ? 0 : 6.31 + (j - 1) * 3.21) - (j > n ? 13 + (j - n - 1) * 1.8 : 0),
          ) < 1e-5,
      )
    );
  }, n);
  assert.equal(await page.locator(".unit-marker").count(), 4);
}
async function home() {
  await check();
  await page.waitForFunction(
    () =>
      !window.tower.moving &&
      window.tower.scene
        .getObjectByName("Residences")
        .children.slice(2)
        .every(
          (g, j) =>
            g.position.y === (j === 0 ? 0 : 6.31 + (j - 1) * 3.21) &&
            g.children.every((c) => !c.material || c.material.opacity === 1),
        ),
  );
}
async function plan(n, id) {
  await check(n, id);
  await page.locator("#plan-" + id + " img[data-loaded=true]").waitFor();
}
try {
  await page.goto(start);
  await ready();
  await check();
  await shot("overview");
  for (const [n, id, i] of [
    [1, "A2", 2],
    [7, "A3", 3],
    [FLOOR_COUNT, "A4", 8],
  ]) {
    if (n === FLOOR_COUNT) await page.emulateMedia({ reducedMotion: "reduce" });
    await level(n);
    await shot("exterior-" + n);
    await click("#anchor-" + id + " button");
    await plan(n, id);
    await shot(id + "-plan");
    await click((n === 7 ? ".room-row" : ".plan-pin") + ":nth-of-type(" + i + ")");
    await check(n, id, i);
    await page.locator(".photo-surface img[data-loaded=true]").waitFor();
    await page.waitForFunction(
      () =>
        Math.abs(window.tower.camera.getWorldDirection(window.tower.camera.position.clone()).y + 1) < 0.00001,
    );
    await shot(id + "-photo-" + i);
    const idle = await page.evaluate(() => window.tower.gl.info.render.frame);
    await page.waitForTimeout(650);
    assert.equal(await page.evaluate(() => window.tower.gl.info.render.frame), idle);
    await press("Escape");
    await plan(n, id);
    await press("Escape");
    await check(n);
    await press("Escape");
    await home();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await level(2);
  await shot("exterior-2");
  await click("#anchor-A1 button");
  await plan(2, "A1");
  await shot("A1-plan");
  await press("2");
  await plan(2, "A2");
  await press("ArrowDown");
  await plan(1, "A2");
  await press("3");
  await plan(1, "A3");
  await page.locator(".level-select select").selectOption("3");
  await plan(3, "A3");
  await page.locator(".level-select select").selectOption("1");
  await plan(1, "A3");
  await click("#plan-A3 .plan-pin:nth-of-type(3)");
  await check(1, "A3", 3);
  await press("ArrowRight");
  await check(1, "A3", 4);
  await press("ArrowUp");
  await check(2, "A3", 4);
  await press("ArrowLeft");
  await check(2, "A3", 3);
  await page.goBack();
  await plan(2, "A3");
  await page.goBack();
  await check(2);
  await page.goBack();
  await home();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await click(".sheet-trigger");
  await click('dialog [aria-label="Floor 1"]');
  await check(1);
  await page.locator("#anchor-A2 button").click();
  await plan(1, "A2");
  await shot("mobile-plan");
  const handle = await page.locator(".expand-sheet").boundingBox();
  await page.mouse.move(160, handle.y + 16);
  await page.mouse.down();
  await page.mouse.move(160, handle.y - 120, { steps: 4 });
  await page.mouse.up();
  await page.locator(".room-panel[data-expanded=true]").waitFor();
  await shot("mobile-rooms");
  await page.locator(".room-row").nth(1).click();
  await check(1, "A2", 2);
  await shot("mobile-photo");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const touch = (type, points = []) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([x, y], id) => ({ id, x, y })) });
  await touch("touchStart", [[309, 334]]);
  await touch("touchMove", [[104, 342]]);
  await touch("touchEnd");
  await check(1, "A2", 3);
  await touch("touchStart", [
    [160, 325],
    [235, 325],
  ]);
  await touch("touchMove", [
    [80, 325],
    [315, 325],
  ]);
  await touch("touchEnd");
  await page.locator(".photo-area[data-zoomed=true]").waitFor();
  await click('[aria-label="Reset photo zoom"]');
  await page.mouse.move(184, 335);
  await page.mouse.wheel(0, -240);
  await page.locator(".photo-area[data-zoomed=true]").waitFor();
  await click(".photo-bar .return-btn");
  await plan(1, "A2");
  await page.goto(start + "&level=1&flat=A3&view=plan&shot=3");
  await ready();
  await check(1, "A3", 3);
  await page.goBack();
  await plan(1, "A3");
  assert.deepEqual(failures, []);
  console.log("PASS • desktop, mobile, reduced motion, touch, keyboard, history, direct link");
} catch (e) {
  console.error(e, failures);
  await page.screenshot({ path: "qa/failure.png" });
  process.exitCode = 1;
} finally {
  await browser.close();
}
