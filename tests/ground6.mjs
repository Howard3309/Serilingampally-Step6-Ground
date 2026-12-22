import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const live = !!process.env.LIVE;
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
  headless: true,
  args: live ? [] : ["--disable-webgl"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 920 }, reducedMotion: "reduce" });
const errs = [];
const mode = live ? "live" : "cached";
page.setDefaultTimeout(90000);
const dest = "qa/step7/ground/";
mkdirSync(dest, { recursive: true });
const snap = async (name) => {
  await page.waitForTimeout(300);
  await page.screenshot({ path: dest + mode + "-" + name + ".jpg", quality: 93 });
};
const click = (sel) => page.locator(sel).first().click(),
  back = () => page.keyboard.press("Escape");
const wait = (sel) => page.locator(sel).first().waitFor();
page.on("pageerror", (e) => errs.push(e.message.slice(0, 150)));
const ready = () =>
  page.waitForFunction(
    () =>
      document.querySelector("#ground-projection")?.style.opacity === "1" &&
      document.querySelectorAll(".zone-footprints polygon[id]").length === 31,
  );
try {
  await page.goto(
    (process.env.SHOWCASE_URL || pathToFileURL(resolve("preview/Serilingampally.html")).href) +
      "?inspect=1&quality=low",
  );
  await wait("main[data-ready=true]");
  await snap("exterior");
  if (live) console.log("Overview calls", await page.evaluate(() => window.tower.gl.info.render.calls));
  await click('.level-rail [aria-label="Ground"]');
  await ready();
  await page.mouse.move(2, 2);
  await snap("ground");
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector(".ground-menu .directory").getBoundingClientRect().bottom <
        document.querySelector(".tools").getBoundingClientRect().top,
    ),
    "Zoom buttons must clear the directory",
  );
  if (live) assert.ok(await page.evaluate(() => window.tower.gl.info.render.calls < 247));
  if (live) console.log("Ground calls", await page.evaluate(() => window.tower.gl.info.render.calls));
  if (live) {
    const levels = await page.evaluate(() =>
      window.tower.scene
        .getObjectByName("Residences")
        .children.filter((g) => ["floor", "terrace"].includes(g.userData.kind))
        .map((g) => [g.name, g.position.y, g.children[0].material.opacity]),
    );
    assert.equal(levels.length, 12);
    levels.forEach(([n, y, opacity], i) => {
      assert.ok(Math.abs(y - ((i === 11 ? 41.62 : 6.31 + i * 3.21) + 13 + i * 1.8)) < 0.0001, n + " " + y);
      assert.equal(opacity, 0.15);
    });
    console.log("All upper levels checked", levels);
  }
  assert.equal(await page.locator(".zone-footprints polygon[id]").count(), 31);
  await page.locator("#foot-reception").hover();
  await wait(".zone-tip");
  assert.match(await page.locator(".zone-tip").innerText(), /258/);
  await snap("hover");
  await click("#foot-reception");
  await wait(".zone-visual img[data-loaded=true]");
  await snap("reception");
  await click(".zone-visual button");
  await wait(".photo-surface img[data-loaded=true]");
  await back();
  await wait(".zone-view .return-btn");
  await back();
  await ready();
  console.log("PASS Ground, hover, reception and photo back");
  if (!live) {
    const ids = await page
      .locator(".directory [data-zone]")
      .evaluateAll((items) => items.map((b) => b.dataset.zone));
    assert.equal(ids.length, 31);
    for (const id of ids) {
      await click('.directory [data-zone="' + id + '"]');
      await wait(".zone-visual img[data-loaded=true]");
      assert.ok(page.url().includes("zone=" + id), id);
      await back();
      await ready();
    }
    console.log("PASS all 31 spaces");
  }

  const box = await page.locator("#foot-tot-lot-02").boundingBox();
  const transform = () => page.locator("#ground-projection").evaluate((el) => el.style.transform);
  const before = await transform();
  const cx = box.x + box.width * 0.5,
    cy = box.y + box.height * 0.5;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 110, cy, { steps: 6 });
  await page.mouse.up();
  await page.waitForFunction(
    (v) => document.querySelector("#ground-projection")?.style.transform !== v,
    before,
  );
  assert.equal(await page.locator(".zone-view").count(), 0);
  console.log("PASS Drag over room rotates the model");
  await click(".back-plans");
  await wait(".ground-picture img[data-loaded=true]");
  await snap("overhead");
  await click("#foot-kitchen");
  await wait(".zone-visual img[data-loaded=true]");
  await back();
  await wait(".ground-picture");
  await click(".model-toggle");
  await ready();
  await click("#foot-tot-lot-02");
  await wait(".zone-visual img[data-loaded=true]");
  await back();
  await ready();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(live ? 2200 : 420);
  await page.mouse.move(2, 2);
  await snap("phone");
  await click("#foot-tot-lot-01");
  await wait(".zone-visual img[data-loaded=true]");
  await back();
  await ready();
  await click(".spaces-toggle");
  await snap("phone-list");
  await click('.directory [data-zone="banquet"]');
  await wait(".zone-visual img[data-loaded=true]");
  await back();
  await ready();
  console.log("PASS overhead switch, kitchen, both courtyards, phone and banquet", errs);
  assert.deepEqual(errs, []);
} catch (e) {
  console.log(
    "ERROR",
    errs,
    page.url().slice(-130),
    await page
      .locator("#view-status")
      .textContent({ timeout: 1000 })
      .catch(() => "?"),
  );
  await snap("error");
  throw e;
} finally {
  await browser.close();
}
