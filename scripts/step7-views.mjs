import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
const before = process.argv.includes("--before"),
  browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH, headless: true });
mkdirSync("qa/step7", { recursive: true });
try {
  const p = await browser.newPage({ viewport: { width: 800, height: 500 }, reducedMotion: "reduce" });
  await p.goto(
    pathToFileURL(resolve(before ? "preview/Before.html" : "preview/Serilingampally.html")).href +
      "?inspect=1&quality=low",
  );
  await p.waitForFunction(
    () => window.tower?.capture && document.querySelector("main[data-ready=true]"),
    null,
    { timeout: 180000 },
  );
  for (const [name, pos, tgt, fov] of [
    ["east", [-56, 19, 79], [-14, 12, 0], 39],
    ["north", [0, 21.6, 117], [0, 21.6, 0], 31],
  ]) {
    const encoded = await p.evaluate(
      ({ pos, tgt, fov }) => {
        const { camera, capture } = window.tower,
          c = camera.clone();
        c.position.set(...pos);
        c.lookAt(...tgt);
        c.aspect = 1.6;
        c.fov = fov;
        c.updateProjectionMatrix();
        return capture(c, 1600, 1000);
      },
      { pos, tgt, fov },
    );
    writeFileSync(
      "qa/step7/" + name + "-" + (before ? "before" : "after") + ".webp",
      Buffer.from(encoded, "base64"),
    );
    console.log(name);
  }
} finally {
  await browser.close();
}

// Pixel comparisons are original captures at one scale, with no edits to the views.
if (!before) {
  const { default: sharp } = await import("sharp");
  const root = "qa/step7/";
  async function pair(file, source, after) {
    const buffers = await Promise.all(
      [source, root + after].map((path) =>
        sharp(path).resize(1200, 750, { fit: "contain", background: "#f0eee8" }).png().toBuffer(),
      ),
    );
    await sharp({ create: { width: 2416, height: 750, channels: 3, background: "#f0eee8" } })
      .composite(buffers.map((input, i) => ({ input, left: 1216 * i, top: 0 })))
      .jpeg({ quality: 94 })
      .toFile(root + file);
  }
  await pair("east-comparison.jpg", root + "east-before.webp", "east-after.webp");
  await pair("north-comparison.jpg", "public/reference/NORTH.webp", "north-after.webp");
  await pair("crown-comparison.jpg", root + "north-before.webp", "north-after.webp");
}
