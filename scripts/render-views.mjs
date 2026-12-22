// Optional WebGL-free orbit cache. Render ONLY the scene (no DOM or UI)
// from the same production entry point and write compressed colour buffers.
import { initial, orbitFrames, orbitStep } from "../scene/viewpoints.ts";
import { FLOOR_COUNT } from "../data/project.ts";
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
const dest = resolve("public/orbit");
mkdirSync(dest, { recursive: true });
const launch = { executablePath: process.env.BROWSER_PATH, headless: true };
const browser = await chromium.launch(launch);
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const failures = [];
  page.on("pageerror", (e) => failures.push(e.message.slice(0, 240)));
  page.on("console", (message) => {
    if (message.type() === "error") failures.push(message.text().slice(0, 480));
  });
  await page.goto(pathToFileURL(resolve("preview/Serilingampally.html")).href + "?inspect=1&quality=low");
  await page.waitForSelector("main[data-ready=true]", { timeout: 240000 });
  const floors = await page.evaluate(
    () =>
      window.tower?.scene
        .getObjectByName("Residences")
        .children.filter((group) => group.userData.kind === "floor").length,
  );
  if (
    floors !== FLOOR_COUNT ||
    !(await page.evaluate(
      () => Math.abs(window.tower.scene.getObjectByName("Terrace").position.y - 41.62) < 1e-5,
    ))
  )
    throw new Error("Rebuild the offline preview and check WebGL 2 before rendering.");
  // Match the common output size once to avoid re-allocating all MSAA,
  // depth and half-resolution buffers twice for every azimuth.
  await page.setViewportSize({ width: 960, height: 600 });
  await page.waitForFunction(() => window.tower.gl.domElement.width > 400, undefined, { timeout: 300000 });
  for (const period of ["day", "night"]) {
    if (period === "night") {
      await page.getByRole("button", { name: "Night" }).click();
      await page.waitForFunction(() => window.tower.scene.environmentIntensity < 0.041, undefined, {
        timeout: 300000,
      });
    }
    for (let index = 0; index < orbitFrames; index++) {
      const encoded = await page.evaluate(
        ({ index, initial, orbitStep }) => {
          const { camera, capture } = window.tower;
          const view = camera.clone();
          const aim = view.position.clone().set(0, initial.y, 0);
          view.position.setFromSphericalCoords(initial.r, initial.p, initial.a + index * orbitStep).add(aim);
          view.lookAt(aim);
          const base = index === 0 ? 1600 : 1200;

          view.aspect = 1.6;
          view.updateProjectionMatrix();
          return capture(view, base, (base * 5) / 8);
        },
        { index, initial, orbitStep },
      );
      if (failures.length || !encoded) throw new Error(failures.join("\n") || "Empty orbit frame");
      const name = period + "-" + index + ".webp";
      writeFileSync(resolve(dest, name), Buffer.from(encoded, "base64"));
      console.log(name);
    }
  }
} finally {
  await browser.close();
}
