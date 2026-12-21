import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { ShapeLibrary } from "@/architecture/geometry";
import { buildArchitecture } from "@/architecture/tower";
import { mapNames, surfaces } from "@/architecture/materials";
import { ownerOf } from "@/architecture/selection";
import { directions, facade, wings, wingIds, planterWidth, galleryBands } from "@/data/facade";
import {
  floorBase,
  FLOOR_COUNT,
  floorName,
  halfX,
  halfZ,
  roof,
  projection,
  parapet,
  slabBottom,
  slabTop,
  stilt,
  storey,
  wing,
} from "@/data/project";
import { focusPose, initial, northFrame, orbitStep, referenceViews } from "@/scene/viewpoints";

const materials = surfaces(mapNames.map(() => new T.Texture()));
const shapes = new ShapeLibrary();
const model = buildArchitecture(shapes, materials);
const levels = Array.from({ length: FLOOR_COUNT }, (_, i) => model.getObjectByName(floorName(i + 1))!);
const approx = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-4, a + " ≠ " + b);

// Read the actual instanced geometry in floor space. Material batching can
// put different kinds of boxes in one packet, so test the transformed bounds.
function instances(group: T.Object3D, name?: string) {
  return group.children.flatMap((mesh) => {
    if (!(mesh instanceof T.InstancedMesh) || (name && mesh.name !== name)) return [];
    mesh.geometry.computeBoundingBox();
    return Array.from({ length: mesh.count }, (_, index) => {
      const matrix = new T.Matrix4();
      mesh.getMatrixAt(index, matrix);
      const bounds = mesh.geometry.boundingBox!.clone().applyMatrix4(matrix);
      const centre = bounds.getCenter(new T.Vector3());
      const size = bounds.getSize(new T.Vector3());
      return { mesh, bounds, centre, size };
    });
  });
}

test("The west elevations translate one wing pitch, including every box and screen", () => {
  const pitch = wing.depth + wing.gap - 1.63;
  for (const [i, group] of levels.entries()) {
    const boxes = instances(group, "Terracotta planters");
    const west = boxes.filter(({ centre }) => centre.x > halfX - 0.1).sort((a, b) => b.centre.z - a.centre.z);
    assert.equal(west.length, 2);
    approx(west[0].centre.z - west[1].centre.z, pitch);
    for (const [k, id] of (["NW", "SW"] as const).entries()) {
      const box = west[k];
      approx(wings[id].z + wings[id].depth / 2 - box.centre.z - facade[id].W[i].runs[0].start, 9.19);
      approx(box.size.z, planterWidth);
      approx(box.bounds.min.y, slabBottom);
      assert.ok(box.bounds.min.x < halfX && box.bounds.max.x > halfX);
    }
    const panels = instances(group, "Green walls").filter(({ centre }) => centre.x > halfX);
    const north = panels.filter((p) => p.centre.z > 0);
    const south = panels.filter((p) => p.centre.z < 0);
    assert.equal(north.length, facade.NW.W[i].gardens.length);
    assert.equal(north.length, south.length + (i === 4 ? 1 : 0));
    for (const [j, panel] of north.slice(north.length - south.length).entries()) {
      approx(panel.centre.z - south[j].centre.z, pitch);
      approx(panel.size.z, south[j].size.z);
      approx(panel.size.y, south[j].size.y);
      assert.equal(ownerOf(panel.mesh), i + 1);
    }
    const piers = instances(group, "Round piers");
    assert.equal(piers.length, 3);
    assert.equal(piers.filter((p) => p.centre.z > halfZ - projection && p.centre.x > 0).length, 2);
    assert.equal(piers.filter((p) => p.centre.x < 0 && p.centre.z > halfZ).length, 1);
    assert.ok(piers.every((p) => p.centre.z > halfZ - projection));
  }
});

test("Every face has a full schedule and the built walls and glazing clear the rail", () => {
  for (const id of wingIds) {
    for (const face of directions) {
      const plans = facade[id][face];
      assert.equal(plans.length, FLOOR_COUNT);
      const limit = face === "E" || face === "W" ? wings[id].depth : wing.width;
      for (const { balconyDepth, planter, gardens, columns, runs, fins } of plans) {
        approx(balconyDepth, projection);
        for (const { start, length } of runs)
          assert.ok(start >= 0 && length > 0 && start + length <= limit + 1e-6);
        for (const fin of fins) assert.ok(fin.face === face && fin.width > 0 && fin.thickness > 0);
        if (planter !== null) {
          assert.equal(columns.length, 0);
          assert.ok(planter > planterWidth / 2 && planter + planterWidth / 2 < limit);
        }
        for (const run of gardens) {
          assert.ok(run.width > 0 && run.start >= 0 && run.start + run.width <= limit);
          assert.ok(run.floor + run.length - 1 <= FLOOR_COUNT);
        }
      }
    }
  }
  for (const group of levels) {
    const boxes = instances(group);
    for (const id of wingIds) {
      const { x, z, depth } = wings[id];
      const wall = boxes.find(
        (p) =>
          Math.abs(p.centre.x - x) < 1e-4 &&
          Math.abs(p.centre.z - z) < 1e-4 &&
          p.mesh.geometry === shapes.box,
      );
      assert.ok(wall);
      approx(wall.size.x, wing.width - 2 * projection);
      approx(wall.size.z, depth - 2 * projection);
      const panes = boxes.filter(
        (p) =>
          ["Solar glass", "Occupied windows"].includes(p.mesh.material.name) &&
          Math.abs(p.centre.x - x) < wing.width / 2 &&
          Math.abs(p.centre.z - z) < depth / 2,
      );
      assert.ok(panes.length > 0);
      for (const { centre, size } of panes) {
        assert.ok(Math.abs(centre.x - x) + size.x / 2 <= wing.width / 2 - 1.2);
        assert.ok(Math.abs(centre.z - z) + size.z / 2 <= depth / 2 - 1.2);
      }
    }
    const slab = instances(group, "Cantilever balconies")[0],
      soffit = instances(group, "Soffits")[0];
    approx(slab.size.y, slabTop - slabBottom);
    assert.ok(slab.size.y > 0.6);
    approx(soffit.size.y, 0.2);
    assert.ok(soffit.bounds.min.y < slab.bounds.min.y && soffit.bounds.max.y >= slab.bounds.min.y);
    const rail = instances(group, "Railings")[0];
    assert.ok(Math.abs(rail.size.y - 1) < 0.05);
    for (const name of ["Railings", "Distant railings"]) {
      assert.ok(instances(group, name)[0].mesh.material.color.r > 0.4);
    }
  }
});

test("Long plants cross slab lines without restarting their texture or sharing floor owners", () => {
  const west = (group: T.Object3D) =>
    instances(group, "Green walls").filter((p) => p.centre.x > halfX && p.centre.z > 0);
  const join = (lower: T.Object3D, upper: T.Object3D) => {
    const a = west(lower).find((p) => p.size.y > storey - 0.01)!;
    const b = west(upper).find((p) => Math.abs(p.centre.z - a.centre.z) < 1e-4)!;
    approx(a.bounds.max.y + lower.position.y, b.bounds.min.y + upper.position.y);
    const v = (p: typeof a) => {
      const uv = p.mesh.geometry.getAttribute("uv");
      return Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    };
    approx(Math.max(...v(a)), Math.min(...v(b)));
    assert.equal(a.mesh.material.map, b.mesh.material.map);
    assert.notEqual(a.mesh.material, b.mesh.material);
  };
  for (const from of [3, 5, 7]) join(levels[from - 1], levels[from]);
  join(levels[FLOOR_COUNT - 1], model.getObjectByName("Terrace")!);
  assert.equal(west(levels[4]).length, 2);
  assert.ok(west(levels[8])[0].size.z > 7);
});

test("Gallery cells and stairs stack from the stilt to the camera's terrace target", () => {
  approx(stilt, 6.31);
  approx(storey, 3.21);
  approx(parapet, 1.405);
  approx(roof, stilt + storey * FLOOR_COUNT);
  approx(initial.y, roof * 0.526);
  approx(initial.a + northFrame * orbitStep, 0);
  approx(focusPose("terrace", 1.6, 0).y, roof);
  for (const [i, group] of levels.entries()) {
    const boxes = instances(group).filter((p) => p.mesh.geometry === shapes.box);
    const treads = boxes.filter((p) => Math.abs(p.size.z - 0.313) < 1e-4);
    assert.ok(treads.length > 0);
    approx(Math.min(...treads.map((p) => p.bounds.min.y)), 0);
    approx(Math.max(...treads.map((p) => p.bounds.max.y)) + group.position.y, floorBase(i + 2));
    approx(focusPose(i + 1, 1.6, 0).y, group.position.y - storey * 0.27);
    const posts = boxes.filter(
      (p) => p.mesh.material.name === "White render" && Math.abs(p.size.y - storey) < 1e-4,
    );
    assert.equal(posts.length, 5);
    const blades = boxes.filter((p) => Math.abs(p.size.z - 0.081) < 1e-4);
    assert.ok(blades.length > 60 && blades.every((p) => p.bounds.max.x < posts[0].bounds.max.x));
    const bands = instances(group, "Gallery gardens");
    assert.equal(
      bands.length,
      (galleryBands[i + 1] ?? []).reduce((n, [, width]) => n + Math.ceil(width), 0),
    );
    assert.ok(group.children.length <= 26, "Unexpected floor draw count");
  }
});

test("The CAD corridor establishes each plan extent and the offset north slabs", () => {
  const ratio = 3.048 / 93.6;
  approx(wing.width, 470.36 * ratio);
  approx(wing.gap, 355.52 * ratio);
  const built = instances(levels[0], "Cantilever balconies");
  assert.equal(built.length, 4);
  for (const id of wingIds) {
    const { x, z, depth } = wings[id];
    const part = built.find((p) => Math.abs(p.centre.x - x) < 1e-4 && Math.abs(p.centre.z - z) < 1e-4)!;
    approx(part.size.z, depth);
    approx(part.size.x, wing.width);
  }
  approx(wings.NE.depth - wings.NW.depth, 39.07 * ratio);
  approx(wings.SW.depth, 519.65 * ratio);
});
test("North fins frame the two different opening patterns", () => {
  for (let i = 0; i < FLOOR_COUNT; i++) {
    const left = facade.NE.N[i],
      right = facade.NW.N[i];
    assert.equal(left.runs.length, 2);
    approx(left.runs[0].length, left.fins[0].at - left.fins[0].width / 2);
    approx(left.runs[1].start, left.fins[0].at + left.fins[0].width / 2);
    approx(right.runs[0].length, right.fins[0].at - right.fins[0].width / 2);
    assert.equal(right.columns.length, 2);
    assert.ok(right.columns.every((p) => p > 0 && p < right.runs[0].length));
    assert.ok(right.fins[0].width > 2 * right.fins[1].width);
    assert.equal(facade.SE.E[i].gardens.length, 0);
  }
});

test("Rendered north blades and west planter axes stay on their traced columns", () => {
  function pixelX(key: "NORTH" | "WEST_SIDE", x: number, z: number) {
    const { width, height, fov, principal, position, target } = referenceViews[key];
    const eye = new T.PerspectiveCamera(fov, width / height, 0.1, 500);
    eye.position.fromArray(position);
    eye.lookAt(new T.Vector3().fromArray(target));
    eye.setViewOffset(width, height, width / 2 - principal[0], height / 2 - principal[1], width, height);
    eye.updateMatrixWorld();
    return ((new T.Vector3(x, stilt, z).project(eye).x + 1) * width) / 2;
  }
  for (const group of levels) {
    const west = instances(group, "Terracotta planters")
      .filter((p) => p.centre.x > 0)
      .map((p) => pixelX("WEST_SIDE", p.bounds.max.x, p.centre.z))
      .sort((a, b) => a - b);
    const north = instances(group, "Vertical fins")
      .filter((p) => p.centre.z > 0 && p.size.x > 3)
      .map((p) => pixelX("NORTH", p.centre.x, p.bounds.max.z))
      .sort((a, b) => a - b);
    assert.equal(west.length, 2);
    assert.equal(north.length, 2);
    // Centre of each outer face, allowing for the radius of the return.
    assert.ok(Math.abs(north[0] - 588) < 2 && Math.abs(north[1] - 1200.5) < 2);
    assert.ok(Math.abs(west[0] - 702.5) < 2 && Math.abs(west[1] - 1370) < 2);
  }
});
