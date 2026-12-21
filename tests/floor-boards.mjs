import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
  headless: true,
  args: ["--disable-webgl"],
});
const url = process.env.SHOWCASE_URL || pathToFileURL(resolve("preview/Serilingampally.html")).href;
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
page.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url().slice(0, 150));
});
page.setDefaultTimeout(25000);
mkdirSync("qa", { recursive: true });
const click = (s) => page.locator(s).click();
const wait = (s) => page.locator(s).first().waitFor();
const screen = async (name) => {
  await page.mouse.move(2, 3);
  await page.waitForTimeout(400);

  if (!name.includes("gallery")) {
    const issues = await page.evaluate(() => {
      const boxes = Array.from(
        document.querySelectorAll(
          ".ground-picture, .overhead-floor .flat-mini, .marker-anchor, .ground-actions button:not(dialog button),.flat-caption",
        ),
      ).map((el) => [el.className, el.getBoundingClientRect()]);
      return boxes
        .filter(
          ([name, b], i) =>
            b.left < -1 ||
            b.right > innerWidth + 1 ||
            b.top < -1 ||
            b.bottom > innerHeight + 1 ||
            b.width < 20 ||
            b.height < 12 ||
            boxes
              .slice(i + 1)
              .some(
                ([, o]) =>
                  b.right > o.left + 1 &&
                  o.right > b.left + 1 &&
                  b.bottom > o.top + 1 &&
                  o.bottom > b.top + 1,
              ),
        )
        .map(([name, b]) => [name, b.toJSON()]);
    });
    assert.deepEqual(issues, [], name + " must fit without overlap");
  }
  await page.screenshot({ path: "qa/" + name + ".jpg", quality: 88 });
};
const esc = () => page.keyboard.press("Escape");
try {
  await page.goto(url, { timeout: 90000 });
  await wait("main[data-ready=true]");
  for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    await click('.level-rail [aria-label="Floor ' + n + '"]');
    await page.waitForFunction(() => {
      const img = Array.from(document.querySelectorAll(".flat-mini img"));
      return img.length === 4 && img.every((im) => im.naturalWidth > 0);
    });
    assert.equal(await page.locator(".level-caption strong").innerText(), "Floor " + n);
    assert.equal(await page.locator(".marker-anchor").count(), 4);
    await page.waitForFunction(
      () =>
        document.querySelector("#floor-projection")?.style.opacity === "1" &&
        document.querySelector(".shared-passage")?.naturalWidth > 0,
    );
  }
  await screen("Floating-floor");
  for (const id of ["A1", "A2", "A3", "A4"]) {
    const rect = await page.locator("#floor-projection [data-flat=" + id + "] img").boundingBox();
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await wait("#plan-" + id + " img[data-loaded=true]");
    await click("#plan-" + id + " .plan-pin:nth-of-type(1)");
    await wait(".photo-surface img[data-loaded=true]");
    await esc();
    await wait("#plan-" + id);
    await esc();
    await page.locator("#showcase").waitFor({ state: "detached" });
    await wait("#floor-projection");
  }
  console.log("PASS four floating image hits into their plans, render and back");
  await click(".back-plans");
  await wait(".overhead-floor");
  await screen("Furnished-floor");
  await click(".expand-plate");
  assert.ok(await page.locator(".plan-scroll").evaluate((el) => el.scrollHeight > el.clientHeight));
  await click(".expand-plate");
  console.log("PASS all ten floors show four plans");
  for (const flat of ["A2", "A3", "A1", "A4"]) {
    await click("#anchor-" + flat + " button");
    await wait("#plan-" + flat + " img[data-loaded=true]");
    assert.equal(await page.locator(".plan-pin").count(), 8);
    await esc();
    await wait(".flat-mini img");
  }
  await click(".model-toggle");
  await wait(".marker-anchor");
  await click(".back-plans");
  await wait(".flat-mini img");
  await click('.level-rail [aria-label="Ground"]');
  await click(".back-plans");
  await wait(".ground-picture img[data-loaded=true]");
  await screen("Furnished-ground");
  await page.locator("#foot-reception").hover();
  await wait(".zone-tip");
  assert.match(await page.locator(".zone-tip").innerText(), /258/);
  await click("#foot-reception");
  await wait(".zone-visual img[data-loaded=true]");
  await esc();
  for (const id of [
    "lobby",
    "co-working",
    "office-east",
    "office-west",
    "dining",
    "stage",
    "men-1",
    "women",
    "tot-lot-02",
    "indoor-games",
    "multipurpose",
    "kitchen",
    "lift-lobby",
    "tot-lot-01",
    "entry",
  ]) {
    await click('.directory [data-zone="' + id + '"]');
    await wait(".zone-visual img[data-loaded=true]");
    if (["office-west", "women", "entry"].includes(id)) await wait(".reference-note");
    await esc();
  }
  console.log("PASS room and related views");
  await click(".all-renders");
  await wait(".photo-surface img[data-loaded=true]");
  assert.equal(await page.locator(".photo-strip button").count(), 28);
  await page.keyboard.press("ArrowRight");
  await wait('.photo-surface img[alt*="45 degrees"][data-loaded=true]');
  await screen("Ground-gallery");
  await page.goBack();
  await wait(".ground-picture");
  await click(".film-btn");
  await page.waitForFunction(() => document.querySelector("video")?.currentTime > 0);
  await esc();
  await wait(".ground-picture");
  console.log("PASS gallery, navigation and walkthrough playback");
  for (const [w, h] of [
    [390, 844],
    [460, 360],
    [320, 568],
    [768, 1024],
    [900, 630],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await screen("Ground-" + w);
    await click('.directory [data-zone="banquet"]');
    await wait(".zone-visual img[data-loaded=true]");
    await esc();
    if (w <= 800) {
      await click(".sheet-trigger");
      await click('dialog [aria-label="Floor 3"]');
    } else await click('.level-rail [aria-label="Floor 3"]');
    await wait(".flat-mini img");
    await screen("Floating-" + w);
    await click(".back-plans");
    await wait(".overhead-floor");
    await screen("Flats-" + w);
    await click("#anchor-A4 button");
    await wait("#plan-A4 img[data-loaded=true]");
    await esc();
    if (w <= 800) {
      await click(".sheet-trigger");
      await click("dialog [aria-label=Ground]");
    } else await click('.level-rail [aria-label="Ground"]');
    await click(".back-plans");
    await wait(".ground-picture img[data-loaded=true]");
    console.log("PASS viewport", w, h);
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await page.screenshot({ path: "../board-error.jpg" });
  console.error(e, errors);
  process.exitCode = 1;
} finally {
  await browser.close();
}
