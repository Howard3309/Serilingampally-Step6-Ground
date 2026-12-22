import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const parkingOnly = process.argv.includes("--parking");
const dir = "qa/step7-360/";
mkdirSync(dir, { recursive: true });
const url = process.env.SHOWCASE_URL || pathToFileURL(resolve("preview/Serilingampally.html")).href;
const b = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
const page = await b.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
const report = [],
  errors = [];
page.setDefaultTimeout(120000);
page.on("pageerror", (e) => {
  errors.push(e.message.slice(0, 240));
  console.error(errors.at(-1));
});
const wait = (sel) => page.locator(sel).first().waitFor();
const back = () => page.keyboard.press("Escape");
const snap = (name) =>
  page.screenshot({ path: dir + name + ".jpg", quality: 94, style: "#fps {visibility:hidden}" });
async function choose(label) {
  await page.locator('.level-rail [aria-label="' + label + '"]').click();
  await page.mouse.move(5, 5);
}
async function sample(name, angle, level, flat) {
  await page.waitForFunction(
    ({ angle, level, flat }) => {
      const { camera, store } = window.tower;
      const v = camera.getWorldDirection(camera.position.clone());
      const s = store.getState();
      return (
        String(s.selectedFloor) === String(level) &&
        s.selectedFlat === (flat || null) &&
        Math.abs(v.y + Math.SQRT1_2) < 0.001 &&
        Math.abs((Math.atan2(v.x, v.z) * 180) / Math.PI - angle) < 0.1
      );
    },
    { angle, level, flat },
    { timeout: 60000 },
  );
  await page.waitForTimeout(360);
  const data = await page.evaluate(
    ({ flat }) => {
      const { scene, camera, gl } = window.tower;
      const house = scene.getObjectByName("Selected cutaway");
      const direction = camera.getWorldDirection(camera.position.clone());
      const model = house.getObjectByName(flat || "A3");
      const p = new URLSearchParams(location.search);
      const names = house.children
        .filter((c) => c.visible)
        .map((c) => [c.name, c.children.reduce((n, m) => n + (m.count || 0), 0)]);
      const stacks = scene
        .getObjectByName("Residences")
        .children.map((c) => [c.name, c.position.y, c.children[0].material.opacity]);
      // Project the centre of a real raised prop and its foot on the floor.
      let offset = null;
      const mesh = model?.getObjectByName("Upholstery");
      if (mesh && model.visible) {
        const m = mesh.matrix.clone();
        mesh.getMatrixAt(0, m);
        const top = camera.position.clone().setFromMatrixPosition(m);
        top.y += m.elements[5] / 2;
        const foot = top.clone();
        foot.y = 0;
        top.applyMatrix4(mesh.matrixWorld).project(camera);
        foot.applyMatrix4(mesh.matrixWorld).project(camera);
        offset = [((top.x - foot.x) * innerWidth) / 2, ((top.y - foot.y) * innerHeight) / 2];
      }
      return {
        level: p.get("level"),
        unit: p.get("flat"),
        status: document.querySelector("#view-status").textContent,
        calls: gl.info.render.calls,
        angle: (Math.atan2(direction.x, direction.z) * 180) / Math.PI,
        elevation: (Math.asin(-direction.y) * 180) / Math.PI,
        offset,
        names,
        stacks,
      };
    },
    { flat },
  );
  console.log(name, data.calls, data.status, data.offset);
  report.push({ name, ...data });
  assert.equal(data.level, String(level));
  assert.equal(data.unit, flat || null);
  const label =
    typeof level === "number"
      ? "Floor " + level
      : level === "ground"
        ? "Ground"
        : level === "basement"
          ? "Basement 01"
          : "Basement 02";
  assert.equal(
    data.status,
    label +
      (flat
        ? ", Flat " + flat
        : typeof level === "number"
          ? ", select a flat"
          : level === "ground"
            ? ", select a zone"
            : ", parking"),
  );
  assert.equal(await page.locator("#floor-projection").count(), 0);
  assert.ok(data.stacks.every(([n]) => n !== "East neighbour"));
  await snap(name);
  return data;
}
async function pair(level, flat) {
  const name = flat ? "flat-" + flat : typeof level === "number" ? "floor-" + level : String(level);
  const start = level === "ground" ? -135 : 0;
  if (!flat && typeof level === "number")
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll(".angled-flats picture")].filter(
          (el) => el.style.opacity === "1" && el.querySelector("img")?.naturalWidth === 4096,
        ).length === 4,
    );
  if (level === "ground") await wait('#ground-projection[data-angled="true"]');
  const a = await sample(name + "-45", start, level, flat);
  await page.keyboard.press("ArrowRight");
  const b = await sample(name + "-orbit", start + 15, level, flat);
  if (typeof level === "number") {
    assert.ok(b.offset);
    if (flat) assert.ok(a.offset && Math.abs(a.offset[0] - b.offset[0]) > 0.01);
    else assert.equal(await page.locator(".angled-flats picture:visible").count(), 0);
    assert.ok(b.names.find(([n, count]) => n === (flat || "A3") && count > 100));
  }
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(320);
}
try {
  await page.goto(url + "?quality=low&inspect=1&stats=1");
  await wait("main[data-ready=true]");
  assert.equal(await page.evaluate(() => !!window.tower.scene.getObjectByName("East neighbour")), false);
  for (const level of parkingOnly ? [] : [11, 7, 1]) {
    await choose("Floor " + level);
    await pair(level);
    if (level === 7)
      for (const id of ["A1", "A2", "A3", "A4"]) {
        const btn = page.locator("#anchor-" + id + " button").first();
        await btn.hover();
        await page.waitForFunction(
          (id) =>
            window.tower.scene.getObjectByName("Selected cutaway").getObjectByName(id).position.y === 0.6,
          id,
        );
        if (id === "A3") await snap("hover-A3");
        await btn.click();
        await page.mouse.move(3, 3);
        await wait("#plan-" + id + " img[data-loaded=true]");
        assert.ok(page.url().includes("view=plan") && page.url().includes("flat=" + id));
        assert.equal(await page.locator(".plan-pin").count(), 8);
        await page
          .locator("#plan-" + id + " img")
          .first()
          .evaluate((img) => img.decode());
        await page.waitForTimeout(300);
        await snap("plan-" + id);
        await page.locator(".plan-pin").first().click();
        await wait(".photo-surface img[data-loaded=true]");
        assert.ok(page.url().includes("shot=1"));
        await back();
        await wait("#plan-" + id);
        await back();
        await wait("#anchor-A1");
        // Existing 3D deep links retain their separate spatial-pin flow.
        await page.evaluate((id) => window.tower.store.getState().selectFlat(id), id);
        await wait("#space-pin-0");
        assert.equal(await page.locator(".space-pin").count(), 8);
        await pair(level, id);
        assert.ok(
          await page.evaluate(
            (id) =>
              ["A1", "A2", "A3", "A4"].every(
                (i) =>
                  window.tower.scene.getObjectByName("Selected cutaway").getObjectByName(i).userData
                    .opacity === (i === id ? 1 : 0.15),
              ),
            id,
          ),
        );
        await page.locator("#space-pin-0").click();
        await wait(".photo-surface img[data-loaded=true]");
        assert.ok(page.url().includes("shot=1"));
        await back();
        await wait(".exit-flat");
        await page.locator(".exit-flat").click();
        await wait("#anchor-A1");
      }
  }
  await choose("Ground");
  await pair("ground");
  await page.locator("#foot-reception").hover();
  await wait(".zone-tip");
  await snap("hover-reception");
  await page.locator("#foot-reception").click();
  await wait(".zone-visual img[data-loaded=true]");
  await back();
  for (const [label, id] of [
    ["Basement 01", "basement"],
    ["Basement 02", "basement-2"],
  ]) {
    await choose(label);
    await pair(id);
    const entry = report.at(-1);
    for (const [n, y, opacity] of entry.stacks.slice(id === "basement" ? 2 : 1)) {
      assert.ok(y >= 13, n);
      assert.equal(opacity, 0.15);
    }
    if (id === "basement-2") assert.ok(entry.names.some(([n, k]) => n === "Lifted B1" && k > 700));
    const [x, y] = await page.evaluate(() => {
      const c = window.tower.camera;
      const p = c.position
        .clone()
        .set((503 - 129.5) * 0.045, 0.75, (861 - 351.5) * 0.045)
        .project(c);
      return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
    });
    await page.mouse.move(x, y);
    await page.waitForFunction(
      () => window.tower.scene.getObjectByName("Parking").children[0].material.uniforms.lifts.value[1] > 0.59,
    );
    await snap(id + "-hover");
    await page.mouse.click(x, y);
    await wait(".photo-surface img[data-loaded=true]");
    await back();
    await wait(".parking-card");
  }
  assert.deepEqual(errors, []);
  assert.ok(
    report.every((v) => v.calls < 247),
    "Low-tier draw-call budget",
  );
  console.log(
    parkingOnly
      ? "PASS Ground, both parking decks and gallery return"
      : "PASS cutaway camera, hover, room photos, parking and navigation",
  );
} catch (e) {
  console.error(
    await page.evaluate(() => [
      location.search,
      document.querySelector("#view-status")?.textContent,
      window.tower?.camera?.position.toArray(),
    ]),
  );
  await snap("debug");
  throw e;
} finally {
  writeFileSync(
    dir + (parkingOnly ? "parking.json" : "browser.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  await b.close();
}
