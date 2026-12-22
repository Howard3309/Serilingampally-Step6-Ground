import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { flatIds, floorplates, floors, flatsForFloor } from "@/data/flats";
import { FLOOR_COUNT, roof, stilt } from "@/data/project";
import { zones } from "@/data/common";
import { bays, printedParking, basementXZ } from "@/data/basement";
import { loadFlat } from "@/architecture/flatLoader";
import { parking, parkingTargets, stiltRooms } from "@/architecture/sectionRooms";
import { roomPoints, scenePose, hitShared } from "@/scene/dollhouse";
import { selectionPose } from "@/scene/viewpoints";
import { targetFor } from "@/architecture/selection";
import { fromURL, toURL, reduceRoute } from "@/lib/navigation";

test("Eleven identical schedules with mock prices and an unchanged stilt", () => {
  assert.equal(FLOOR_COUNT, 11);
  assert.equal(stilt, 6.31);
  assert.equal(Math.round(roof * 1000), 41620);
  for (const { number } of floors) {
    const units = flatsForFloor(number);
    assert.deepEqual(
      units.map((f) => f.area),
      [2788, 2826, 3037, 2790],
    );
    assert.ok(units.every((f) => f.mock && Number.isFinite(f.price)));
    const url = new URL("https://example.test/?level=" + number + "&quality=low&inspect=1");
    const r = fromURL(url);
    assert.deepEqual(r, { step: "level", level: number });
    const flat = reduceRoute(r, { type: "flat", id: "A3" });
    const photo = reduceRoute(flat, { type: "shot", index: 2 });
    assert.deepEqual(reduceRoute(fromURL(toURL(photo, url)), { type: "back" }), flat);
  }
});
test("Cutaway poses match the apartment and Ground reference directions at 45 degrees", () => {
  for (const level of [1, 7, 11, "ground", "basement", "basement-2"] as const)
    for (const aspect of [0.48, 1.6]) {
      const p = selectionPose(level, aspect, 1.7);
      assert.equal(p.p, Math.PI / 4);
      assert.equal(p.a, level === "ground" ? Math.PI / 4 : -Math.PI);
      for (const id of flatIds)
        if (typeof level === "number") {
          const pose = scenePose(level, id, aspect)!;
          assert.equal(pose.p, Math.PI / 4);
          assert.equal(pose.x, floorplates[id].x);
          assert.equal(pose.z, floorplates[id].z);
        }
    }
});
test("Procedural fallback includes solid objects and eight room anchors inside each flat", async () => {
  for (const id of flatIds) {
    const item = await loadFlat(id, {});
    assert.equal(item.type, "procedural");
    assert.ok(item.kit.parts.length > 100);
    assert.ok(item.kit.parts.some((p) => p.h >= 1.3));
    assert.ok(item.kit.parts.some((p) => p.kind === 1));
    const f = floorplates[id],
      pts = roomPoints(id);
    assert.equal(pts.length, 8);
    assert.ok(
      pts.every((p) => Math.abs(f.x - p.x) < f.width / 2 && Math.abs(f.z - p.z) < f.depth / 2 && p.y > 0),
    );
  }
});
test("GLB has priority and uses the matching world centre without changing scale", async () => {
  const geometry = new T.BoxGeometry(6, 1.4, 9);
  const obj = await loadFlat("A3", { A3: "/models/flats/A3.glb" }, async (url) => {
    assert.equal(url, "/models/flats/A3.glb");
    const mesh = new T.Mesh(geometry);
    mesh.position.set(4, 30, 2);
    return new T.Group().add(mesh);
  });
  assert.equal(obj.type, "glb");
  const box = new T.Box3().setFromObject(obj.group);
  const centre = box.getCenter(new T.Vector3());
  assert.ok(Math.abs(centre.x - floorplates.A3.x) < 1e-6 && Math.abs(centre.z - floorplates.A3.z) < 1e-6);
  assert.ok(Math.abs(box.min.y) < 1e-6);
  assert.equal(box.max.x - box.min.x, 6);
});
test("Both basements expose the recorded bays, stair and lift pairs and ramp", () => {
  const kit = parking();
  assert.equal(printedParking, 38);
  assert.equal(bays.length, 37);
  assert.equal(parkingTargets.length, 42);
  for (const id of ["basement", "basement-2"] as const) {
    assert.deepEqual(targetFor(id, id), { opacity: 1, lift: 0 });
    for (const level of ["ground", 1, 11, "terrace"] as const) {
      const m = targetFor(level, id);
      assert.equal(m.opacity, 0.15);
      assert.ok(m.lift >= 13);
    }
    for (const target of parkingTargets) {
      const [x, y, r, d] = target.box;
      assert.equal(hitShared(...basementXZ([(x + r) / 2, (y + d) / 2]), id), target.id);
      assert.ok(kit.parts.filter((p) => p.zone === target.id).length >= 6);
    }
  }
  assert.deepEqual(targetFor("basement", "basement-2"), { lift: 13, opacity: 0.15 });
  const deck = stiltRooms();
  for (const z of zones)
    assert.ok(
      deck.parts.some((p) => p.zone === z.id && p.kind === 11),
      z.id,
    );
  assert.ok(deck.parts.some((p) => p.zone === "banquet" && p.kind === 2 && p.w > 1.4));
});

import { photographicWeight } from "@/scene/angled";
import { groundRegions } from "@/data/angledGround";
import sharp from "sharp";

test("Every flat click has one step to its own furnished plan, photo and return", () => {
  for (const { number: level } of floors) {
    const url = new URL("https://example.test/?level=" + level + "&inspect=1");
    const route = fromURL(url);
    for (const id of flatIds) {
      const plan = reduceRoute(route, { type: "plan", id });
      assert.deepEqual(plan, { step: "plan", level, id });
      assert.deepEqual(fromURL(toURL(plan, url)), plan);
      for (let index = 0; index < 8; index++) {
        const shot = reduceRoute(plan, { type: "shot", index });
        assert.equal(shot.step, "shot");
        assert.deepEqual(reduceRoute(fromURL(toURL(shot, url)), { type: "back" }), plan);
      }
      assert.deepEqual(reduceRoute(plan, { type: "back" }), route);
    }
  }
});

test("The 45° renders return after a full orbit, with geometry in between", () => {
  const camera = new T.PerspectiveCamera();
  for (const level of [1, 7, 11, "ground"] as const) {
    const pose = selectionPose(level, 1.6, 0);
    for (const sign of [-1, 1]) {
      for (const deg of [0, 4, 15, 90, 180, 270, 360, 720]) {
        camera.position.setFromSphericalCoords(pose.r, pose.p, pose.a + (sign * deg * Math.PI) / 180);
        camera.lookAt(0, 0, 0);
        const weight = photographicWeight(camera, level);
        if (deg === 4) assert.ok(weight > 0 && weight < 1);
        else assert.equal(weight, deg % 360 === 0 ? 1 : 0);
      }
    }
  }
});

test("Five full-resolution cutouts, responsive copies, and a matching pick region for every Ground zone", async () => {
  for (const id of [...flatIds, "ground"]) {
    for (const w of [4096, 1440]) {
      const img = await sharp("public/flats/angled/" + id + "-" + w + ".webp").metadata();
      assert.equal(img.width, w);
      assert.equal(img.height, Math.round((w * (id === "ground" ? 2982 : 3278)) / 4096));
      assert.ok(img.hasAlpha);
    }
  }
  assert.deepEqual(Object.keys(groundRegions).sort(), zones.map((z) => z.id).sort());
  for (const vertices of Object.values(groundRegions)) {
    assert.ok(vertices.length >= 3 && vertices.every(([x, y]) => x >= 0 && y >= 0 && x <= 1200 && y <= 874));
  }
});
