// Run after npm run preview:offline with BROWSER_PATH pointing at Chrome or Chromium.
import { FLOOR_COUNT, floorName, floorBase, halfZ, storey } from "../data/project.ts";
import { initial as overview } from "../scene/viewpoints.ts";
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const launch = { executablePath: process.env.BROWSER_PATH, headless: true };
const browser = await chromium.launch(launch);
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 375 }, hasTouch: true });
  const failures = [];
  page.on("pageerror", (err) => failures.push(err.message.slice(0, 160)));
  page.on("console", (m) => {
    if (m.type() === "error") failures.push(m.text().slice(0, 150));
  });
  const preview = pathToFileURL(resolve("preview/Serilingampally.html")).href;
  await page.goto(preview + "?inspect&stats=1");
  await page.waitForSelector("main[data-ready=true]", { timeout: 240000 });
  assert.ok(await page.evaluate(() => !!window.tower), "The test requires WebGL 2");
  const details = await page.evaluate(() => {
    const { gl, scene } = window.tower,
      ctx = gl.getContext(),
      gpu = ctx.getExtension("WEBGL_debug_renderer_info");
    return {
      renderer: gpu ? ctx.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : "Unknown",
      quality: window.tower.quality,
      mobile: window.tower.mobile,
      glass:
        scene.getObjectByName("Solar glass").material.envMap === scene.environment &&
        scene.environment !== null,
      floors: scene.getObjectByName("Residences").children.filter((g) => g.userData.kind === "floor").length,
    };
  });
  assert.equal(details.floors, FLOOR_COUNT);
  assert.equal(details.glass, true);
  assert.equal(details.mobile, true);
  assert.equal(details.quality, "medium");
  console.log(details);
  // Software rendering can take several seconds per frame, especially
  // during the switch from the ground view back to the full tower.
  const software = /swiftshader|llvmpipe/i.test(details.renderer);
  page.setDefaultTimeout(software ? 240000 : 90000);
  assert.deepEqual(
    await page
      .locator(".level-rail .level-button")
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label"))),
    [
      "Terrace",
      ...Array.from({ length: FLOOR_COUNT }, (_, i) => "Floor " + (FLOOR_COUNT - i)),
      "Ground",
      "Basement 01",
      "Basement 02",
    ],
  );
  const position = () => page.evaluate(() => window.tower.camera.position.toArray());
  const initial = await position();
  const changed = async (old) =>
    page.waitForFunction(
      (old) => window.tower.camera.position.distanceTo({ x: old[0], y: old[1], z: old[2] }) > 0.5,
      old,
    );
  const home = async () => {
    await page.getByRole("button", { name: "Reset view" }).click();
    await page.waitForFunction(
      (a) => window.tower.camera.position.distanceTo({ x: a[0], y: a[1], z: a[2] }) < 0.2,
      initial,
    );
  };
  const session = await page.context().newCDPSession(page);
  const touch = (type, pts = []) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch("touchStart", [[235, 182]]);
  await touch("touchMove", [[157, 185]]);
  await touch("touchEnd");
  await changed(initial);
  const after = await position();
  assert.ok(Math.abs(after[0] - initial[0]) > 0.1);
  console.log("Touch orbit passed", after);
  await touch("touchStart", [
    [180, 190],
    [300, 190],
  ]);
  await touch("touchMove", [
    [138, 190],
    [342, 190],
  ]);
  await touch("touchEnd");
  const radius = () =>
    page.evaluate((y) => window.tower.camera.position.distanceTo({ x: 0, y, z: 0 }), overview.y);
  assert.ok((await radius()) < overview.r - 4);
  console.log("Pinch passed", await radius());
  await home();
  console.log("Reset passed");
  await page.mouse.move(196, 190);
  await page.mouse.down();
  await page.mouse.move(272, 183, { steps: 4 });
  await page.mouse.up();
  await changed(initial);
  console.log("Pointer orbit passed", await position());
  await page.mouse.wheel(0, -240);
  assert.ok((await radius()) < overview.r);
  console.log("Wheel passed", await radius());
  await page.getByRole("button", { name: "Night" }).click();
  await page.waitForFunction(() => window.tower.scene.environmentIntensity < 0.044, undefined);
  const night = await page.evaluate(
    () => window.tower.scene.getObjectByName("HDR sky").material.uniforms.dusk.value,
  );
  assert.ok(night > 0.98);
  console.log("Night passed", night);
  await page.getByRole("button", { name: "Day", exact: true }).click();
  await page.waitForFunction(() => window.tower.scene.environmentIntensity > 0.348, undefined);
  console.log("Day passed");
  console.log("Most recent sample", await page.locator("#fps").textContent());
  const selection = () => page.evaluate(() => window.tower.store.getState().selectedFloor);
  assert.equal(await selection(), null, "Neither a mouse drag, a one-finger drag nor a pinch should select");
  await home();
  // Compare complete, settled frames. Orbiting skips the post stack.
  await page.waitForFunction(() => !window.tower.moving && window.tower.gl.info.render.calls < 330);
  const rest = await page.evaluate(() => window.tower.gl.info.render.calls);
  assert.ok(
    rest >= 50 + FLOOR_COUNT * 19 && rest <= 70 + FLOOR_COUNT * 26,
    "Unexpected idle draw call count: " + rest,
  );
  const bases = Array.from({ length: FLOOR_COUNT }, (_, i) => floorBase(i + 1));
  const levelAtRest = async () => {
    const start = Date.now();
    await page.waitForFunction(
      ({ home, bases }) => {
        const { scene, camera } = window.tower;
        const levels = scene
          .getObjectByName("Residences")
          .children.filter((g) => g.userData.kind === "floor");
        return (
          !window.tower.moving &&
          camera.position.distanceTo({ x: home[0], y: home[1], z: home[2] }) < 0.1 &&
          levels.every(
            (g, i) =>
              g.position.y === bases[i] &&
              g.children.every((c) => !c.isMesh || (!c.material.transparent && c.material.opacity === 1)),
          ) &&
          scene.getObjectByName("Flat overlays").children.every((n) => !n.visible)
        );
      },
      { home: initial, bases },
    );
    console.log("Home pose and all materials restored in", Date.now() - start, "ms", await position());
  };
  const waitFocus = async (n) =>
    page.waitForFunction(
      ({ n, bases }) => {
        const root = window.tower.scene.getObjectByName("Residences");
        return root.children
          .filter((g) => g.userData.kind === "floor")
          .every((g) => {
            const i = g.userData.number;
            return (
              g.position.y === bases[i - 1] + (i <= n ? 0 : 13 + (i - n - 1) * 1.8) &&
              g.children.every(
                (c) =>
                  !c.isMesh ||
                  (c.material.opacity === (i === n ? 1 : 0.15) && c.material.transparent === (i !== n)),
              )
            );
          });
      },
      { n, bases },
    );
  const project = (coords) =>
    page.evaluate((coords) => {
      const camera = window.tower.camera;
      const p = camera.position
        .clone()
        .set(...coords)
        .project(camera);
      return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
    }, coords);
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await page.setViewportSize({ width: 900, height: 630 });
  await page.waitForFunction(() => Math.abs(window.tower.camera.aspect - 900 / 630) < 0.001);
  await levelAtRest();
  const coords = await project([-11, floorBase(7) + storey / 2, halfZ + 0.25]);
  await page.mouse.move(...coords);
  await page.waitForFunction(() => window.tower.store.getState().hoveredFloor === 7);
  await page.mouse.click(...coords);
  await waitFocus(7);
  assert.equal(await selection(), 7);
  assert.equal(await page.locator('.level-rail [aria-label="Floor 7"]').getAttribute("aria-pressed"), "true");
  assert.deepEqual(await page.locator(".unit-marker span").allTextContents(), [
    "2,788 sft",
    "2,826 sft",
    "3,037 sft",
    "2,790 sft",
  ]);
  console.log("3D raycast, floor sync, opacity and lift passed", rest, "resting calls");
  assert.equal(await page.locator(".flat-mini img").count(), 4);
  await page.locator("#floor-projection").waitFor();
  await page.locator(".marker-anchor").first().waitFor();
  // Exercise the furnished image hit area first, well away from the DOM marker.
  const a3 = await project([-9, floorBase(7) + storey, 19.5]);
  assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, a3), "CANVAS");
  await page.mouse.move(...a3);
  await page.waitForSelector("[role=tooltip]");
  assert.match(
    await page.getByRole("tooltip").innerText(),
    /Flat A3[\s\S]*3,037 sft[\s\S]*Typical[\s\S]*North[\s\S]*Sample price/,
  );
  await page.locator("#anchor-A2 button").hover();
  await page.waitForFunction(() => window.tower.store.getState().hoveredFlat === "A2");
  await page.mouse.click(...a3);
  assert.equal(await page.evaluate(() => window.tower.store.getState().selectedFlat), "A3");
  assert.equal(await page.locator("dialog[open]").count(), 0);
  // The flat now opens its furnished plan. Dismiss that step before
  // exercising the original exterior floor interruption and reset.
  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowUp");
  assert.equal(await selection(), 8);
  await page.keyboard.press("ArrowDown");
  assert.equal(await selection(), 7);
  await page.locator('.level-rail [aria-label="Floor 2"]').click();
  assert.equal(await selection(), 2);
  assert.equal(await page.evaluate(() => window.tower.store.getState().selectedFlat), null);
  await waitFocus(2);
  console.log("Floor 2 settled");
  assert.deepEqual(await page.locator(".unit-marker span").allTextContents(), [
    "2,788 sft",
    "2,826 sft",
    "3,037 sft",
    "2,790 sft",
  ]);
  await page.keyboard.press("Escape");
  console.log("Restoring whole tower");
  await levelAtRest();
  assert.equal(await selection(), null);
  assert.equal(await page.evaluate(() => window.tower.gl.info.render.calls), rest);
  console.log("Flat hit, tooltip, interruption, shared schedule and exact restore passed");
  await page.locator('.level-rail [aria-label="Ground"]').click();
  await page.waitForFunction(
    () => window.tower.scene.getObjectByName("Floor_01").children[0].material.opacity === 0.15,
  );
  assert.equal(await page.locator(".unit-marker").count(), 0);
  assert.ok((await page.locator("[data-zone]").count()) > 0);
  console.log("Ground view settled", await position());
  await page.locator('.level-rail [aria-label="Terrace"]').click();
  await page.waitForFunction(
    (name) => window.tower.scene.getObjectByName(name).children[0].material.opacity === 1,
    floorName(FLOOR_COUNT),
  );
  assert.equal(await page.locator(".unit-marker").count(), 0);
  console.log("Terrace materials restored", await position());
  await page.mouse.click(888, 153);
  assert.equal(await selection(), null);
  await levelAtRest();
  console.log("Ground, terrace and background dismissal passed");
  await session.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => Math.abs(window.tower.camera.aspect - 390 / 844) < 0.001);
  await page.touchscreen.tap(...(await project([-11, floorBase(7) + storey / 2, halfZ + 0.25])));
  assert.equal(await selection(), 7);
  await page.locator(".sheet-trigger").tap();
  await page.locator('dialog [aria-label="Floor 2"]').tap();
  await waitFocus(2);
  console.log("Floor 2 settled");
  await page.locator("#anchor-A3 button").tap();
  assert.equal(await page.evaluate(() => window.tower.store.getState().selectedFlat), "A3");
  assert.match(await page.locator(".flat-info").innerText(), /3,037 sft/);
  await page.keyboard.press("Escape");
  await page.locator("#floor-projection").waitFor();
  await home();
  await levelAtRest();
  assert.equal(await selection(), null);
  console.log("Touch floor selection, bottom sheet, flat tap and reset passed");
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
