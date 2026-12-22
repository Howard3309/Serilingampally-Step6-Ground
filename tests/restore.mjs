// Test live state after keyboard dismissal against the captured Step 1.2 model.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const baseline = JSON.parse(readFileSync("tests/step1.2-motion.json", "utf8"));
const browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
const report = [];
try {
  const page = await browser.newPage({ viewport: { width: 460, height: 360 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(180000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    pathToFileURL(resolve("preview/Serilingampally.html")).href + "?quality=low&inspect=1&stats=1",
  );
  await page.waitForFunction(() => document.querySelector("main[data-ready=true]") && window.tower?.scene);
  for (let n = 0; n <= baseline.length; n++) {
    await page.evaluate((n) => window.tower.store.getState().selectFloor(n || "ground"), n);
    await page.waitForFunction(
      (n) =>
        window.tower.scene
          .getObjectByName("Residences")
          .children.slice(2)
          .every(
            (g, i) =>
              g.children[0].material.opacity === (i === n ? 1 : 0.15) &&
              Math.abs(
                g.position.y - (i === 0 ? 0 : 6.31 + (i - 1) * 3.21) - (i > n ? 13 + (i - n - 1) * 1.8 : 0),
              ) < 1e-6,
          ),
      n,
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () =>
        window.tower.store.getState().selectedFloor === null &&
        window.tower.scene
          .getObjectByName("Residences")
          .children.slice(2)
          .every((g) => g.children[0].material.opacity === 1),
    );
    const result = await page.evaluate(() =>
      window.tower.scene
        .getObjectByName("Residences")
        .children.slice(2)
        .map((g) => [
          g.position.y,
          ...new Set(g.children.filter((o) => o.isMesh).map((o) => o.material.opacity)),
        ]),
    );
    assert.deepEqual(
      result.slice(0, 11),
      baseline[n % baseline.length].restored
        .slice(0, 11)
        .map(([y, lift, alpha, ...opacity]) => [y, ...opacity]),
    );
    assert.equal(result.length, 13);
    for (const i of [11, 12]) {
      assert.ok(Math.abs(result[i][0] - (i === 11 ? 38.41 : 41.62)) < 1e-6);
      assert.deepEqual(result[i].slice(1), [1]);
    }
    report.push({ level: n || "ground", groupsChecked: result.length, matched: true });
    console.log("Level", n || "ground", "restored Step 1.2 positions and opacities after Esc");
  }
  await page.evaluate(() => {
    const s = window.tower.store.getState();
    s.selectFloor(1);
    s.selectFlat("A2");
    s.dispatch({ type: "unfold" });
  });
  await page.waitForFunction(
    () =>
      document.querySelector(".plan-paper img")?.naturalWidth > 0 &&
      window.tower.store.getState().route.step === "plan",
  );
  await page.locator(".plan-pin").nth(1).click();
  await page.waitForFunction(() => document.querySelector(".photo-surface img")?.naturalWidth > 0);
  assert.deepEqual(errors, []);
  console.log("Offline plan and photo decoded");
  mkdirSync("qa", { recursive: true });
  writeFileSync("qa/step7/restore.json", JSON.stringify(report, null, 2) + "\n");
} finally {
  await browser.close();
}
