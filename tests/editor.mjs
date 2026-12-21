// Run on a disposable *development* copy: the Save actions update its position files.
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
if (process.env.EDITOR_TEST_COPY !== "1")
  throw new Error("Run on a disposable working copy with EDITOR_TEST_COPY=1");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.BROWSER_PATH,
  args: ["--disable-webgl"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 920 },
    permissions: ["clipboard-read", "clipboard-write"],
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(80000);
  for (const [dir, route, size] of [
    ["a4", "level=1&flat=A4", 8],
    ["common", "level=ground", 21],
  ]) {
    const file = "data/flats/" + dir + ".hotspots.json";
    const old = JSON.parse(readFileSync(file, "utf8"));
    await page.goto(
      (process.env.SHOWCASE_URL || "http://localhost:3000/") + "?hotspots=edit&view=plan&" + route,
    );
    const pins = page.locator(".plan-pin[data-edit=true]");
    await pins.first().waitFor();
    assert.equal(await pins.count(), size);
    await page.waitForTimeout(600);
    const { x, y, width, height } = await pins.first().boundingBox();
    const a = x + width / 2,
      b = y + height / 2;
    await page.mouse.move(a, b);
    await page.mouse.down();
    await page.mouse.move(a - 20, b + 21, { steps: 6 });
    await page.mouse.up();
    await page.getByText("Copy JSON", { exact: true }).click();
    await page.getByText("Copied", { exact: true }).waitFor();
    const copy = JSON.parse(await page.evaluate(() => navigator.clipboard.readText()));
    assert.notEqual(old[dir + "-1"].x, copy[dir + "-1"].x);
    const response = page.waitForResponse((r) => r.url().endsWith("api/hotspots"));
    await page.getByText("Save", { exact: true }).click();
    assert.equal((await response).status(), 200);
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), copy);
    console.log("PASS", dir, size, "dots, drag, clipboard and file save");
  }
} finally {
  await browser.close();
}
