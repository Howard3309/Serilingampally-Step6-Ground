import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";

test("ingest tolerates missing and empty folders, chooses a named plan, and preserves manual positions", async () => {
  const root = mkdtempSync(join(tmpdir(), "flat-import-"));
  const run = () =>
    execFileSync(process.execPath, [resolve("scripts/ingest-assets.mjs")], { cwd: root, stdio: "pipe" });
  const load = (name: string) =>
    JSON.parse(readFileSync(join(root, "data/flats", name + ".generated.json"), "utf8"));
  try {
    mkdirSync(join(root, "incoming/A1"), { recursive: true });
    run();
    for (const id of ["a1", "a2", "a3", "a4", "common", "basement"])
      assert.deepEqual(load(id), { plan: null, shots: [] });
    const positions = JSON.stringify({ "a4-1": { x: 0.33, y: 0.72, lookAngleDeg: 25 } });
    const file = join(root, "data/flats/a4.hotspots.json");
    writeFileSync(file, positions);
    const dest = join(root, "incoming/A4");
    mkdirSync(dest);
    for (const [name, w, h] of [
      ["my_layout.jpeg", 320, 300],
      ["10.jpg", 170, 230],
      ["2_Lounge.png", 230, 170],
    ] as const) {
      await sharp({ create: { width: w, height: h, channels: 3, background: "#345678" } }).toFile(
        join(dest, name),
      );
    }
    run();
    const data = load("a4");
    assert.equal(data.plan.w, 320);
    assert.deepEqual(
      data.shots.map((s: { title: string }) => s.title),
      ["Lounge", "Interior 2"],
    );
    assert.equal(data.shots[0].x, 0.33);
    run();
    assert.deepEqual(load("a4"), data);
    assert.equal(readFileSync(file, "utf8"), positions);
    assert.equal(readdirSync(join(root, "public/flats/a4")).length, 24);
    for (const size of [24, 320, 640, 1280, 2048]) {
      const { width } = await sharp(
        join(root, "public", data.plan.src.replace("2048", size.toString())),
      ).metadata();
      assert.equal(width, size);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
