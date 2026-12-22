import { zones, commonShots, groundPlan } from "@/data/common";
import { bays, basementPlan, printedParking } from "@/data/basement";
import { FLOOR_COUNT } from "@/data/project";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import * as T from "three";
import { floors as levels, residences, atLevel, flatsForFloor, flatIds, floorplates } from "@/data/flats";
import { ShapeLibrary } from "@/architecture/geometry";
import { buildArchitecture } from "@/architecture/tower";
import { buildSite } from "@/architecture/site";
import { mapNames, surfaces } from "@/architecture/materials";
import { LevelMotion, ownerOf, rank } from "@/architecture/selection";
import { createVolumes } from "@/scene/volumes";
import { focusPose } from "@/scene/viewpoints";
import { reduceRoute as go, overview, announcement, fromURL, toURL } from "@/lib/navigation";
import { useViewer } from "@/lib/viewer";
import { variant } from "@/lib/images";
import { damped } from "@/lib/motion";
import baseline from "./step1.2-motion.json";

const shapes = new ShapeLibrary(),
  materials = surfaces(mapNames.map(() => new T.Texture()));
const building = buildArchitecture(shapes, materials);
test("residential schedules, the same four plates and media, original sample values", () => {
  const v = createVolumes();
  assert.equal(levels.length, FLOOR_COUNT);
  for (const l of levels) {
    const flats = flatsForFloor(l.number);
    assert.deepEqual(
      flats.map((f) => f.id),
      flatIds,
    );
    v.show(l.number, 1, null, null);
    for (const [i, f] of flats.entries()) {
      const media = atLevel(l.number, f.id),
        p = floorplates[f.id];
      assert.equal(media.areaSft, f.area);
      assert.equal(media.plan, residences[f.id].plan);
      assert.equal(media.shots, residences[f.id].shots);
      assert.equal(v.meshes[i].userData.id, f.id);
      assert.equal(v.meshes[i].position.x, p.x);
      assert.equal(v.meshes[i].position.z, p.z);
      assert.equal(f.mock, true);
      const offset = Math.max(l.number - 1, 0);
      assert.ok(f.price > 0);
      if (l.number === 1) assert.equal(f.price, [203, 207, 224, 203][i] * 100000);
      assert.equal(f.status, ["available", "hold", "available", "sold"][(i + offset) % 4]);
    }
  }
  assert.deepEqual(
    flatIds.map((k) => floorplates[k].quadrant),
    ["SW", "NW", "NE", "SE"],
  );
  for (const id of flatIds) assert.equal(atLevel(FLOOR_COUNT, id), atLevel(1, id));
  v.dispose();
});
test("all imagery has local derivatives, valid coordinates and globally unique photo IDs", () => {
  const ids = new Set<string>();
  for (const f of [
    ...Object.values(residences),
    { plan: groundPlan, shots: commonShots },
    { plan: basementPlan, shots: [] },
  ]) {
    if (!f.plan) {
      assert.deepEqual(f.shots, []);
      continue;
    }
    assert.ok(f.plan.w > 0 && f.plan.h > 0);
    for (const shot of f.shots) {
      assert.ok(!ids.has(shot.id));
      ids.add(shot.id);
      assert.ok(shot.x >= 0 && shot.x <= 1 && shot.y >= 0 && shot.y <= 1);
      assert.ok(shot.title && shot.room && Number.isFinite(shot.lookAngleDeg));
      assert.equal(shot.thumb, variant(shot.src, 320));
    }
    for (const { src } of [f.plan, ...f.shots]) {
      assert.match(src, /^\/flats\/(a[1-4]|common|basement)\//);
      for (const w of [24, 320, 640, 1280, 2048])
        for (const fmt of w < 640 ? ["webp"] : ["webp", "avif"]) {
          const file = "public" + variant(src, w, fmt);
          assert.ok(existsSync(file), file);
        }
    }
  }
});
test("transitions reject jumps, missing plans and invalid indices", () => {
  const level = go(overview, { type: "level", level: 1 });
  assert.equal(go(overview, { type: "flat", id: "A2" }), overview);
  for (const n of [-1, 0, FLOOR_COUNT + 1, 1.25, NaN])
    assert.equal(go(level, { type: "level", level: n }), level);
  assert.equal(go(level, { type: "shot", index: 3 }), level);
  const missing = flatIds.find((k) => !residences[k].plan);
  if (missing) {
    const flat = go(level, { type: "flat", id: missing });
    assert.equal(go(flat, { type: "unfold" }), flat);
    assert.deepEqual(go(flat, { type: "back" }), level);
    assert.match(announcement(flat), /Interiors coming soon/);
  }
  const flat = go(level, { type: "flat", id: "A2" });
  const plan = go(flat, { type: "unfold" });
  assert.equal(plan.step, "plan");
  assert.equal(announcement(plan), "Floor 1, Flat A2, furnished plan");
  for (const index of [-1, 30, 1.2, NaN]) assert.equal(go(plan, { type: "shot", index }), plan);
  const shot = go(plan, { type: "shot", index: 1 });
  assert.equal(go(shot, { type: "flat", id: "A1" }), shot);
  assert.deepEqual(go(shot, { type: "level", level: 7 }), { ...shot, level: 7 });
  assert.deepEqual(go(plan, { type: "flat", id: "A3" }), { ...plan, id: "A3" });
  let route = shot;
  for (const step of [plan, level, overview]) {
    route = go(route, { type: "back" });
    assert.deepEqual(route, step);
  }
});
test("one-based shot links round trip on every level, preserving flags and fragment", () => {
  const url = new URL("https://example.org/?stats=1&quality=low&inspect=1&hotspots=edit#tour");
  for (const l of levels) {
    const a = go(overview, { type: "level", level: l.number });
    const b = go(a, { type: "flat", id: "A3" }),
      c = go(b, { type: "unfold" }),
      d = go(c, { type: "shot", index: 2 });
    for (const route of [overview, a, b, c, d]) {
      const link = toURL(route, url);
      assert.deepEqual(fromURL(link), route);
      assert.equal(link.hash, "#tour");
      for (const [k, v] of url.searchParams) assert.equal(link.searchParams.get(k), v);
    }
    assert.equal(toURL(d, url).searchParams.get("shot"), "3");
  }
  for (const q of ["?flat=A1", "?level=", "?level=99", "?level=-1", "?level=5e0"])
    assert.deepEqual(fromURL(new URL(q, url)), overview);
});
test("Ground has a single common footprint and no flats", () => {
  const group = building.getObjectByName("Ground")!;
  assert.ok(group.getObjectByName("Ground walls"));
  assert.ok(!group.getObjectByName("Cantilever balconies"));
  assert.deepEqual(flatsForFloor(0), []);
  assert.equal(new Set(zones.map((z) => z.id)).size, zones.length);
  assert.deepEqual(
    zones.filter((z) => z.area).map((z) => z.area),
    [
      "258 SQFT",
      "2002.2 SQFT",
      "364 SQFT",
      "125.8 SQFT",
      "125.8 SQFT",
      "484 SQFT",
      "749.7 SQFT",
      "191 SQFT",
      "1611 SQFT",
      "192 SQFT",
      "83 SQFT",
      "79 SQFT",
      "61.6 SQFT",
      "42.4 SQFT",
      "144 SQ.YDS",
      "184 SQ.YDS",
    ],
  );
  assert.deepEqual(
    zones.flatMap((z) => z.hotspots.map((s) => s.id)).sort(),
    commonShots.map((s) => s.id).sort(),
  );
  assert.equal(printedParking, 38);
  assert.equal(bays.length, 37);
  for (const label of ["Basement_01", "Basement_02"]) {
    const b = building.getObjectByName(label)!;
    assert.equal((b.getObjectByName("Parking bays") as T.InstancedMesh).count, bays.length);
    assert.ok(!b.visible);
  }
  const normal = focusPose(1, 1.6, 1),
    base = focusPose("ground", 1.6, 1);
  assert.deepEqual({ ...normal, y: base.y }, base);
  assert.ok(Math.abs(normal.y - base.y - 6.31) < 1e-6);
});
test("gateway, cars, planting and boundary structures clear the extended envelope", () => {
  const site = buildSite(shapes, materials);
  site.updateMatrixWorld(true);
  const envelope = new T.Box3().setFromObject(building.getObjectByName("Ground")!);
  for (const part of site.children) {
    if (!(part instanceof T.InstancedMesh)) continue;
    part.geometry.computeBoundingBox();
    for (let j = 0; j < part.count; j++) {
      const matrix = new T.Matrix4();
      part.getMatrixAt(j, matrix);
      const bounds = part.geometry.boundingBox!.clone().applyMatrix4(matrix.premultiply(part.matrixWorld));
      // The continuous ground, paving and flat contact textures run underneath the slabs.
      if (bounds.max.y <= 0.2 || part.name === "Stilt AO") continue;
      assert.ok(!bounds.intersectsBox(envelope), part.name + " " + j + " " + JSON.stringify(bounds));
    }
  }
});
test("settled lift, opacity and material restoration match the unmodified Step 1.2 capture", () => {
  const motions = building.children.slice(2).map((g) => new LevelMotion(g, ownerOf(g)!));
  function settle() {
    for (let i = 0; i < 180; i++)
      for (const m of motions) m.update(useViewer.getState().selectedFloor, null, 1 / 60);
    return motions.map((m) => [
      m.group.position.y,
      m.lift.value,
      m.alpha.value,
      ...new Set(m.bindings.map((b) => b.local.opacity)),
    ]);
  }
  const { dispatch } = useViewer.getState();
  for (const number of ["ground" as const, ...levels.map((l) => l.number)]) {
    dispatch({ type: "level", level: number });
    const selected = settle();
    if (typeof number === "number") {
      if (number <= 10) assert.deepEqual(selected.slice(0, 11), baseline[number].selected.slice(0, 11));
      for (const [i, row] of selected.entries()) {
        assert.equal(row[1], i > number ? 13 + (i - number - 1) * 1.8 : 0);
        assert.equal(row[2], i === number ? 1 : 0.15);
      }
    } else
      for (const [i, m] of motions.entries()) {
        assert.equal(m.lift.value, i ? 13 + (i - 1) * 1.8 : 0);
        assert.equal(m.alpha.value, i ? 0.15 : 1);
      }
    dispatch({ type: "back" });
    const restored = settle();
    assert.deepEqual(restored.slice(0, 11), baseline[0].restored.slice(0, 11));
    assert.deepEqual(
      restored.slice(11).map((row) => [Math.round(row[0] * 100), ...row.slice(1)]),
      [
        [3841, 0, 1, 1],
        [4162, 0, 1, 1],
      ],
    );
  }
});
test("critically damped plan flight is monotonic with fixed endpoints", () => {
  let prev = 0;
  for (let i = 0; i <= 100; i++) {
    const t = damped(i / 100);
    assert.ok(t >= prev && t <= 1);
    prev = t;
  }
  assert.equal(damped(0), 0);
  assert.equal(prev, 1);
});

test("Ground and parking routes reject flats and preserve the logical back stack", () => {
  const url = new URL("https://local.test/?inspect=1&stats=1");
  for (const level of ["ground", "basement", "basement-2", "terrace"] as const) {
    const r = go(overview, { type: "level", level });
    assert.equal(go(r, { type: "flat", id: "A1" }), r);
    const map = go(r, { type: "drawing" });
    for (const item of [r, map]) assert.deepEqual(fromURL(toURL(item, url)), item);
    if (level === "terrace") {
      assert.equal(r, map);
      continue;
    }
    assert.deepEqual(go(map, { type: "back" }), r);
    if (level !== "ground") {
      assert.equal(go(r, { type: "zone", zone: "reception" }), r);
      continue;
    }
    assert.equal(go(map, { type: "zone", zone: "missing" }), map);
    for (const zone of zones) {
      const detail = go(map, { type: "zone", zone: zone.id });
      assert.deepEqual(go(detail, { type: "back" }), map);
      assert.deepEqual(fromURL(toURL(detail, url)), detail);
      for (let i = 0; i < zone.hotspots.length; i++) {
        const shot = go(detail, { type: "shot", index: i });
        assert.deepEqual(fromURL(toURL(shot, url)), shot);
        assert.deepEqual(go(shot, { type: "back" }), detail);
      }
    }
  }
});
