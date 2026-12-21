import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { zones, commonShots, findZone } from "@/data/common";
import {
  photosFor,
  groundGallery,
  parkingShots,
  siteShots,
  referenceNote,
  furnishedUV,
} from "@/data/gallery";
import { useViewer } from "@/lib/viewer";
import { fromURL, toURL, reduceRoute, visibleShots, type Route } from "@/lib/navigation";
import { variant } from "@/lib/images";

test("Every supplied common view is reachable and has all its responsive assets", () => {
  assert.equal(commonShots.length, 21);
  assert.equal(groundGallery.length, 28);
  assert.equal(new Set(groundGallery.map((s) => s.id)).size, 28);
  assert.equal(new Set(groundGallery.map((s) => s.src)).size, 28);
  assert.equal(siteShots.length, 6);
  assert.equal(parkingShots.length, 1);
  for (const s of groundGallery) {
    for (const w of [24, 320, 640, 1280, 2048]) {
      for (const fmt of w < 640 ? ["webp"] : ["webp", "avif"])
        assert.ok(existsSync("public" + variant(s.src, w, fmt)));
    }
  }
  for (const z of zones) {
    assert.ok(photosFor(z).length, z.id);
    assert.equal(Boolean(referenceNote(z)), !z.hotspots.length, z.id);
  }
  assert.equal(photosFor(findZone("kitchen")!)[0].title, "Kitchen");
  assert.match(photosFor(findZone("tot-lot-01")!)[0].title, /East courtyard/);
  assert.match(photosFor(findZone("tot-lot-02")!)[0].title, /West courtyard/);
  assert.equal(photosFor(findZone("lift-lobby")!)[0].title, "Lift lobby");
  assert.ok(existsSync("public/walkthrough.mp4"));
});

test("The furnished plan registration keeps the zones within the image and tracks the two courts", () => {
  for (const z of zones)
    for (const p of z.polygon)
      assert.ok(
        furnishedUV(p).every((n) => n >= 0 && n <= 1),
        z.id,
      );
  for (const [id, x, y] of [
    ["tot-lot-01", 0.7, 0.54],
    ["tot-lot-02", 0.33, 0.54],
    ["reception", 0.6, 0.31],
    ["kitchen", 0.75, 0.79],
  ] as const) {
    const coords = findZone(id)!.polygon.map(furnishedUV);
    for (const [i, value] of [x, y].entries())
      assert.ok(
        Math.min(...coords.map((p) => p[i])) < value && Math.max(...coords.map((p) => p[i])) > value,
        id,
      );
  }
});

test("Gallery deep links keep the level and step back once", () => {
  const root = new URL("https://example.test/?campaign=qa");
  for (const level of ["ground", "basement", "basement-2"] as const) {
    const r: Route = { step: "level", level };
    const g = reduceRoute(r, { type: "gallery" });
    const count = visibleShots(g).length;
    assert.equal(count, level === "ground" ? 28 : 1);
    assert.equal(reduceRoute(r, { type: "gallery", index: count }), r);
    for (let index = 0; index < count; index++) {
      const p = reduceRoute(g, { type: "shot", index });
      assert.deepEqual(fromURL(toURL(p, root)), p);
      assert.equal(toURL(p, root).searchParams.get("campaign"), "qa");
      assert.deepEqual(reduceRoute(p, { type: "back" }), r);
    }
  }
});

test("Ground and residential levels open the furnished cutaway on first click and on reselect", () => {
  const store = useViewer.getState();
  for (const level of [1, 7, "ground", 3] as const) {
    store.selectFloor(level);
    assert.equal(useViewer.getState().modelView, true);
    store.setModelView(false);
    store.selectFloor(level);
    assert.equal(useViewer.getState().modelView, true);
    store.setModelView(false);
  }
  store.clearSelection();
});
