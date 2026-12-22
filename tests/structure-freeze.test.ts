import { FLOOR_COUNT } from "@/data/project";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
import { ShapeLibrary } from "@/architecture/geometry";
import { surfaces, mapNames } from "@/architecture/materials";
import { buildArchitecture } from "@/architecture/tower";

const building = buildArchitecture(new ShapeLibrary(), surfaces(mapNames.map(() => new T.Texture())));
building.updateMatrixWorld(true);

function measure(group: T.Object3D) {
  let vertices = 0;
  const bounds = new T.Box3(),
    instance = new T.Matrix4();
  group.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const geometry = node.geometry;
    geometry.computeBoundingBox();
    const count = node instanceof T.InstancedMesh ? node.count : 1;
    vertices += geometry.getAttribute("position").count * count;
    for (let i = 0; i < count; i++) {
      if (node instanceof T.InstancedMesh) node.getMatrixAt(i, instance);
      else instance.identity();
      bounds.union(geometry.boundingBox.clone().applyMatrix4(instance.premultiply(node.matrixWorld)));
    }
  });
  return {
    children: group.children.length,
    vertices,
    boundsMm: [...bounds.min.toArray(), ...bounds.max.toArray()].map((x) => Math.round(x * 1000) || 0),
  };
}
function compare(file: string, groups: T.Object3D[]) {
  const path = "tests/" + file + ".json";
  const measured = Object.fromEntries(groups.map((g) => [g.name, measure(g)]));
  if (process.env.CAPTURE_STRUCTURE === file)
    writeFileSync(path, JSON.stringify(measured, null, 2) + "\n", { flag: "wx" });
  assert.deepEqual(measured, JSON.parse(readFileSync(path, "utf8")));
}
test("Step 7 • eleven residential levels and raised terrace", () => {
  assert.equal(building.children.length, FLOOR_COUNT + 4);
  assert.equal(Math.round(building.getObjectByName("Terrace")!.position.y * 1000), 41620);
  compare("structure-freeze", building.children.slice(3));
});
test("Ground and basement drawing snapshots", () => compare("ground", building.children.slice(0, 3)));

import { fingerprint } from "./fingerprint";
test("Every Step 6 residential mesh, instance transform, UV and tint is unchanged", () => {
  const original = JSON.parse(readFileSync("tests/step6-floors.json", "utf8"));
  assert.equal(original.length, 10);
  assert.deepEqual(building.children.slice(3, 13).map(fingerprint), original);
});
