// Compare actual headings, not just the existence of a control or a URL.
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const live = !!process.env.LIVE;
const base = process.env.SHOWCASE_URL || pathToFileURL(resolve("preview/Serilingampally.html")).href;
const b = await chromium.launch({
  executablePath: process.env.BROWSER_PATH,
  headless: true,
  args: live ? ["--enable-unsafe-swiftshader"] : ["--disable-webgl"],
});
const p = await b.newPage({
  viewport: live ? { width: 960, height: 640 } : { width: 1280, height: 800 },
  reducedMotion: "reduce",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
p.setDefaultTimeout(90000);
const folder = "qa/step7-360/" + (live ? "webgl" : "fallback") + "/";
mkdirSync(folder, { recursive: true });
const shot = async (name) => p.screenshot({ path: folder + name + ".jpg", quality: 93 });
const choose = async (name) => {
  await p.locator('.level-rail [aria-label="' + name + '"]').click();
  await p.mouse.move(7, 7);
};
const art = async (ground = false, width = 4096) =>
  p.waitForFunction(
    ({ ground, width }) => {
      const pics = [...document.querySelectorAll(ground ? "#angle-ground" : ".angled-flats picture")];
      return (
        pics.length === (ground ? 1 : 4) &&
        pics.every((el) => el.style.opacity === "1" && el.querySelector("img").naturalWidth === width)
      );
    },
    { ground, width },
  );
const azimuth = (target) =>
  p.waitForFunction(
    ({ target, live }) => {
      const compass = document.querySelector("#compass-disc")?.style.transform || "";
      const heading = parseFloat(compass.slice(7));
      if (!Number.isFinite(heading) || Math.cos(heading - target) < 0.99999) return false;
      if (live) {
        const c = window.tower.camera;
        const v = c.getWorldDirection(c.position.clone());
        return Math.abs(v.y + Math.SQRT1_2) < 0.001 && Math.cos(Math.atan2(-v.x, -v.z) - target) > 0.99999;
      }
      return true;
    },
    { target, live },
  );
try {
  await p.goto(base + "?quality=low&inspect=1&level=7&campaign=review");
  await p.waitForSelector("main[data-ready=true]");
  assert.equal(await p.locator("[data-renderer=cached]").count(), live ? 0 : 1);
  await art();
  for (const ground of [false, true]) {
    if (ground) {
      await choose("Ground");
      await art(true);
    }
    const start = ground ? Math.PI / 4 : -Math.PI,
      key = ground ? "ArrowLeft" : "ArrowRight",
      name = ground ? "ground" : "floor";
    const direction = ground ? -1 : 1;
    await azimuth(start);
    await shot(name + "-0");
    for (let i = 1; i <= 24; i++) {
      await p.keyboard.press(key);
      await azimuth(start + (direction * i * Math.PI) / 12);
      if (i < 24)
        await p.waitForFunction(
          (ground) =>
            ground
              ? document.querySelector("#ground-projection")?.dataset.angled === "false"
              : document.querySelector("#angle-A3")?.style.opacity === "0",
          ground,
        );
      if (i === 24) await art(ground);
      if (i % 6 === 0) {
        console.log(name, i * 15, "degrees");
        await shot(name + "-" + i * 15);
      }
    }
    // A drag must never be interpreted as a click on a room or flat.
    const dragY = ((ground ? 383 : 230) * p.viewportSize().height) / 800;
    const dragScale = p.viewportSize().width / 1280;
    await p.mouse.move(790 * dragScale, dragY);
    await p.mouse.down();
    await p.mouse.move(265 * dragScale, dragY, { steps: 7 });
    await p.mouse.up();
    await p.waitForFunction(
      (start) =>
        Math.cos(parseFloat(document.querySelector("#compass-disc").style.transform.slice(7)) - start) < -0.1,
      start,
    );
    await p.waitForTimeout(700);
    assert.equal(new URL(p.url()).searchParams.get("flat"), null);
    assert.equal(new URL(p.url()).searchParams.get("zone"), null);
    await p.locator(".angle-reset").click();
    await azimuth(start);
    await art(ground);
    console.log("PASS", name, "full revolution, large drag and 45° reset");
  }
  if (!live) {
    for (let i = 1; i <= 11; i++) {
      await choose("Floor " + i);
      await art();
      assert.equal(new URL(p.url()).searchParams.get("level"), String(i));
      assert.equal(await p.locator("#view-status").textContent(), "Floor " + i + ", select a flat");
    }
    for (const id of ["A1", "A2", "A3", "A4"]) {
      const { x, y, width, height } = await p.locator("#angle-" + id + " img").boundingBox();
      const cx = x + width * 0.56,
        cy = y + height * 0.51;
      console.log("Checking artwork, plan and shortcut", id);
      await p.mouse.move(4, 4);
      await p.mouse.move(cx, cy);
      await p.waitForSelector("#angle-" + id + "[data-raised=true]");
      assert.equal(await p.locator(".angle-art[data-raised=true]").count(), 1);
      await p.mouse.click(cx, cy);
      await p.waitForSelector("#plan-" + id + " img[data-loaded=true]");
      assert.equal(await p.locator(".plan-pin").count(), 8);
      await p
        .locator("#plan-" + id + " img")
        .first()
        .evaluate((img) => img.decode());
      await p.waitForTimeout(340);
      await shot("plan-" + id);
      await p.locator(".plan-pin").first().click();
      await p.waitForSelector(".photo-surface img[data-loaded=true]");
      await p.keyboard.press("Escape");
      await p.locator(".photo-surface").waitFor({ state: "detached" });
      await p.keyboard.press("Escape");
      await p.locator("#showcase").waitFor({ state: "detached" });
      await art();
      await p.keyboard.press(id[1]);
      await p.waitForSelector("#plan-" + id + " img[data-loaded=true]");
      await p.keyboard.press("Escape");
      await p.locator("#showcase").waitFor({ state: "detached" });
      await art();
    }
    console.log("PASS 11 levels with 4K artwork and all four plan targets by image and keyboard");
    await p.setViewportSize({ width: 390, height: 844 });
    await art(false, 1440);
    await shot("mobile");
    assert.equal(new URL(p.url()).searchParams.get("campaign"), "review");
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await shot("debug");
  throw e;
} finally {
  await b.close();
}
