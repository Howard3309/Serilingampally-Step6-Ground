import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { ShapeLibrary } from "@/architecture/geometry";
import { mapNames, surfaces } from "@/architecture/materials";
import { buildArchitecture } from "@/architecture/tower";
import { buildSite } from "@/architecture/site";
import {
  FLOOR_COUNT,
  stilt,
  roof,
  storey,
  floorName,
  corridor,
  halfX,
  siteX,
  halfZ,
  siteZ,
} from "@/data/project";
import { floors, areasSft, flatIds } from "@/data/flats";
import { existsSync, readFileSync } from "node:fs";
import { referenceViews, northFrame, orbitFrames } from "@/scene/viewpoints";

import { LevelMotion, ownerOf, flatCentre, targetFor, levelBase } from "@/architecture/selection";
import { flatsForFloor, inventory } from "@/data/flats";
import { useViewer, levelList, type Level } from "@/lib/viewer";
import { createVolumes } from "@/scene/volumes";

const shapes = new ShapeLibrary(),
  m = surfaces(mapNames.map(() => new T.Texture()));
const building = buildArchitecture(shapes, m),
  site = buildSite(shapes, m);
test("Area schedules match both plans", () => {
  assert.deepEqual(
    flatIds.map((id) => areasSft[id]),
    [2788, 2826, 3037, 2790],
  );
  for (const level of floors) {
    assert.equal(level.type, "typical");
    assert.equal(level.areasSft, areasSft);
  }
  assert.equal(floors.length, FLOOR_COUNT);
});
test("CAD parameters set the road setbacks and corridor width", () => {
  assert.equal(corridor, 3.048);
  assert.equal(siteX - halfX, 8);
  assert.equal(siteZ - halfZ, 8);
});
test("Every storey is independently addressable with instanced components", () => {
  assert.deepEqual(
    building.children.map((group) => group.name),
    [
      "Basement_02",
      "Basement_01",
      "Ground",
      ...Array.from({ length: FLOOR_COUNT }, (_, i) => floorName(i + 1)),
      "Terrace",
    ],
  );
  const levels = building.children.filter((child) => child.userData.kind === "floor");
  assert.equal(levels.length, FLOOR_COUNT);
  assert.equal(new Set(levels.map((n) => n.name)).size, FLOOR_COUNT);
  for (const [index, node] of levels.entries()) {
    assert.ok(node instanceof T.Group);
    assert.equal(node.name, floors[index].name);
    assert.equal(node.position.y, stilt + index * storey);
    for (const name of [
      "Floor slabs",
      "Cantilever balconies",
      "Vertical fins",
      "Railings",
      "Terracotta planters",
    ]) {
      const parts = node.children.filter((n) => n.name === name);
      assert.ok(parts.every((p) => p instanceof T.InstancedMesh));
      assert.ok(parts.reduce((sum, p) => sum + (p as T.InstancedMesh).count, 0) >= 4, node.name + " " + name);
    }
    node.visible = false;
    assert.ok(levels.filter((x) => x !== node).every((x) => x.visible));
    node.visible = true;
  }
  assert.equal(building.getObjectByName("Terrace")?.position.y, roof);
  assert.equal(building.getObjectByName("Ground")?.position.y, 0);
});
test("All shared geometry is finite, with valid indices and bounds", () => {
  for (const [id, shape] of shapes.geometries) {
    shape.computeBoundingSphere();
    assert.ok(Number.isFinite(shape.boundingSphere?.radius), id);
    const n = shape.getAttribute("position").count;
    if (shape.index)
      assert.ok(
        shape.index.array.every((i) => i < n),
        id,
      );
    else assert.equal(n % 3, 0);
  }
  for (const object of [building, site])
    object.traverse((node) => {
      if (node instanceof T.InstancedMesh) assert.ok(node.instanceMatrix.array.every(Number.isFinite));
    });
});
test("Site, lighting states and local maps are present", () => {
  for (const name of [
    "Porte-cochere",
    "Canopy LED",
    "Security cabin",
    "Palm canopy",
    "White kerb",
    "Footpath",
    "North road",
    "Driveway",
  ])
    assert.ok(site.getObjectByName(name), name);
  const intensity = m.lit.emissiveIntensity;
  m.setLight(1);
  assert.ok(m.lit.emissiveIntensity > intensity);
  for (const name of [...mapNames, "amber.hdr"]) assert.ok(existsSync("public/maps/" + name));
});

const levels = building.children.map((group) => new LevelMotion(group, ownerOf(group)!));
function settle(selected: Level | null) {
  for (let n = 0; n < 180; n++) {
    const running = levels.map((m) => m.update(selected, null, 1 / 60));
    if (!running.includes(true)) return;
  }
  assert.fail("Springs did not settle");
}

test("Each floor isolates its materials while sharing geometry, textures and shader hooks", () => {
  const used = new Set<T.Material>();
  const groups = levels.filter((m) => typeof m.level === "number");
  assert.equal(groups.length, FLOOR_COUNT);
  const ref = groups[0].group.getObjectByName("Floor slabs") as T.InstancedMesh;
  for (const { bindings, group, level } of groups) {
    assert.equal((group.getObjectByName("Floor slabs") as T.InstancedMesh).geometry, ref.geometry);
    assert.equal(ownerOf(group.getObjectByName("Railings")!), level);
    assert.ok(bindings.length > 5);
    for (const { local, base } of bindings) {
      assert.notEqual(local, base);
      assert.equal(used.has(local), false);
      used.add(local);
      assert.equal(local.transparent, false);
      assert.equal(local.opacity, 1);
      assert.equal(local.onBeforeCompile, base.onBeforeCompile);
      assert.equal(local.customProgramCacheKey(), base.customProgramCacheKey());
      if (local instanceof T.MeshStandardMaterial && base instanceof T.MeshStandardMaterial) {
        assert.equal(local.map, base.map);
        assert.equal(local.roughnessMap, base.roughnessMap);
        assert.equal(local.normalMap, base.normalMap);
      }
    }
  }
});
test("Level 7 remains opaque, lower floors stay down, upper floors lift, and every material restores", () => {
  m.setLight(0);
  settle(null);
  const rest = levels.map(({ group }) => group.position.y);
  settle(7);
  for (const [i, motion] of levels.entries()) {
    const { level, bindings, group } = motion;
    if ((typeof level === "number" && level > 7) || level === "terrace")
      assert.ok(group.position.y > rest[i]);
    else assert.equal(group.position.y, rest[i]);
    for (const { local, base } of bindings) {
      assert.equal(local.opacity, base.opacity * (level === 7 ? 1 : 0.15));
      assert.equal(local.transparent, level !== 7 || base.transparent);
    }
  }
  assert.equal(targetFor(8, 7).lift, 13);
  assert.ok(targetFor(9, 7).lift > targetFor(8, 7).lift);
  settle(null);
  for (const [i, { group, bindings }] of levels.entries()) {
    assert.equal(group.position.y, rest[i]);
    for (const { local, base } of bindings) {
      assert.equal(local.transparent, base.transparent);
      assert.equal(local.opacity, base.opacity);
      assert.equal(local.forceSinglePass, base.forceSinglePass);
      assert.equal(local.alphaTest, base.alphaTest);
    }
  }
});
test("A moving level can reverse, follow night changes, and settle at its original transform", () => {
  const floor = levels.find((m) => m.level === 8)!;
  floor.update(2, 8, 0.08);
  const y = floor.group.position.y;
  assert.ok(y > levelBase(8));
  floor.update(FLOOR_COUNT, null, 0);
  assert.equal(floor.group.position.y, y);
  m.setLight(1);
  settle(FLOOR_COUNT);
  assert.equal(floor.group.position.y, levelBase(8));
  for (const { local, base } of floor.bindings) {
    if (local instanceof T.MeshStandardMaterial && base instanceof T.MeshStandardMaterial) {
      assert.equal(local.emissiveIntensity, base.emissiveIntensity);
      assert.ok(local.emissive.equals(base.emissive));
    }
  }
  m.setLight(0);
  settle("ground");
  for (const level of levels) {
    assert.equal(level.alpha.value, level.level === "ground" ? 1 : 0.15);
    assert.equal(level.lift.value, targetFor(level.level, "ground").lift);
  }
  settle("terrace");
  assert.ok(levels.every((m) => m.alpha.value === 1 && m.lift.value === 0));
  settle(null);
});

test("Four wing quadrants and sample inventory match the selected floor's area schedule", () => {
  assert.deepEqual(
    flatIds.map((id) => {
      const p = flatCentre(id);
      return [Math.sign(p.x), Math.sign(p.z)];
    }),
    [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ],
  );
  assert.equal(inventory.length, FLOOR_COUNT);
  const volumes = createVolumes();
  for (const floor of floors) {
    const flats = flatsForFloor(floor.number);
    assert.deepEqual(
      flats.map((f) => f.id),
      flatIds,
    );
    assert.deepEqual(
      flats.map((f) => f.facing),
      ["South", "North", "North", "South"],
    );
    assert.deepEqual(new Set(flats.map((f) => f.status)), new Set(["available", "sold", "hold"]));
    volumes.show(floor.number, 1, null, null);
    for (const [i, flat] of flats.entries()) {
      assert.equal(flat.area, floor.areasSft[flat.id]);
      assert.equal(flat.type, floor.type);
      assert.ok(flat.mock && flat.price > 0);
      assert.equal(volumes.meshes[i].userData.area, flat.area);
      assert.ok(volumes.meshes[i].position.equals(flatCentre(flat.id)));
    }
  }
  volumes.show(7, 0, null, null);
  assert.equal(volumes.group.visible, false);
  volumes.dispose();
});
test("Viewer navigation, hover, reset and dismissal never retain another floor’s flat", () => {
  const read = useViewer.getState;
  const { selectFloor, selectFlat, hoverFlat, stepFloor, request, clearSelection } = read();
  assert.deepEqual(levelList, [
    "terrace",
    ...floors.map((f) => f.number).reverse(),
    "ground",
    "basement",
    "basement-2",
  ]);
  selectFloor(7);
  hoverFlat("A3");
  selectFlat("A3");
  assert.equal(read().selectedFloor, 7);
  assert.equal(read().hoveredFlat, "A3");
  assert.equal(read().selectedFlat, "A3");
  stepFloor(1);
  assert.equal(read().selectedFloor, 8);
  assert.equal(read().hoveredFlat, null);
  assert.equal(read().selectedFlat, null);
  stepFloor(-1);
  assert.equal(read().selectedFloor, 7);
  selectFloor(FLOOR_COUNT + 1);
  assert.equal(read().selectedFloor, 7);
  selectFloor(FLOOR_COUNT);
  stepFloor(1);
  stepFloor(1);
  selectFlat("A1");
  assert.equal(read().selectedFloor, "terrace");
  assert.equal(read().selectedFlat, null);
  selectFloor(1);
  stepFloor(-1);
  hoverFlat("A2");
  assert.equal(read().selectedFloor, "ground");
  assert.equal(read().hoveredFlat, null);
  clearSelection();
  assert.equal(read().selectedFloor, null);
  stepFloor(1);
  selectFlat("A4");
  request("reset");
  assert.equal(read().selectedFloor, null);
  assert.equal(read().selectedFlat, null);
});

test("The documented top level, gateway alignment and fallback views agree with the model", () => {
  const guide = readFileSync("README.md", "utf8");
  assert.ok(guide.includes(floorName(FLOOR_COUNT)));
  assert.ok(guide.includes(roof.toFixed(2) + " m"));
  const canopy = site.getObjectByName("Porte-cochere") as T.InstancedMesh;
  const cabin = site.getObjectByName("Security cabin") as T.InstancedMesh;
  const canopyBounds = new T.Box3().setFromObject(canopy);
  assert.ok(new T.Box3().setFromObject(cabin).max.y < canopyBounds.min.y);
  const balcony = building.getObjectByName(floorName(1))!.getObjectByName("Cantilever balconies")!;
  balcony.updateWorldMatrix(true, false);
  const edge = new T.Box3().setFromObject(balcony);
  const difference = edge.min.y - canopyBounds.max.y;
  assert.ok(difference > 0.25 && difference < 0.48);
  const supports = site.getObjectByName("Canopy supports") as T.InstancedMesh;
  assert.equal(supports.count, 2);
  assert.equal((site.getObjectByName("Car bodies") as T.InstancedMesh).count, 2);
  assert.ok(canopyBounds.min.z > edge.max.z);
  assert.ok(guide.includes("day-" + northFrame + ".webp"));
  for (const period of ["day", "night"]) {
    for (let i = 0; i < orbitFrames; i++) {
      const path = "public/orbit/" + period + "-" + i + ".webp";
      const bytes = readFileSync(path);
      assert.equal(bytes.toString("ascii", 0, 4), "RIFF", path);
      assert.equal(bytes.readUInt32LE(4) + 8, bytes.length, path);
      assert.equal(bytes.toString("ascii", 8, 8 + "WEBP".length), "WEBP", path);
    }
  }
});

test("No East neighbour remains in the site geometry", () => {
  assert.equal(site.getObjectByName("East neighbour"), undefined);
});

test("All six comparison cameras are level and paired with the supplied WebP images", () => {
  assert.equal(Object.keys(referenceViews).length, 6);
  for (const [key, pose] of Object.entries(referenceViews)) {
    const bytes = readFileSync("public/reference/" + key + ".webp");
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    assert.equal(pose.position[1], pose.target[1]);
    assert.ok(pose.width > pose.height && pose.fov > 0 && pose.fov < 100);
    assert.ok(pose.principal[0] > 0 && pose.principal[0] < pose.width);
    assert.ok(pose.principal[1] > 0 && pose.principal[1] < pose.height);
  }
});
