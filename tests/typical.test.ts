import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import * as THREE from "three";
import layout from "@/data/typical-layout.json";
import { flatIds, floorplates, floors, residences } from "@/data/flats";
import { corridor, wing, halfX, storey } from "@/data/project";
import { createVolumes, floorMatrix } from "@/scene/volumes";
import { selectionPose } from "@/scene/viewpoints";
import { useViewer, showingPlans } from "@/lib/viewer";
const [left, top, W, H] = layout.bounds;
const unit = corridor / layout.corridor[2];
const approx = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.0001, a + " vs " + b);
test("Each supplied furnished image registers with its own tower footprint and opens eight views", () => {
  approx(W * unit, 2 * halfX);
  approx(H * unit, wing.eastDepth + wing.gap + wing.rearDepth);
  for (const id of flatIds) {
    const [x, y, w, h] = layout.flats[id].rect,
      p = floorplates[id];
    approx((x - left + w / 2) * unit, halfX - p.x);
    approx((y - top + h / 2) * unit, wing.eastDepth + wing.gap / 2 - p.z);
    approx(w * unit, p.width);
    approx(h * unit, p.depth);
    assert.ok(existsSync("public/flats/typical/" + id + ".webp"));
    assert.equal(residences[id].shots.length, 8);
  }
  assert.ok(existsSync("public/flats/typical/passage.webp"));
});
test("Both landings and lift openings connect to the passage on the drawing side", () => {
  const [x, y, w, h] = layout.corridor,
    [east, south] = layout.stairs;
  assert.equal(layout.passenger.side, "west");
  assert.equal(layout.service.side, "north");
  approx(w * unit, 3.048);
  approx(x + w, layout.passenger.rect[0]);
  approx(x + w, layout.service.rect[0]);
  approx(x, south[0]);
  approx(y + h, south[1]);
  approx(w, south[2]);
  assert.ok(
    east[0] > x + w && east[1] > layout.passenger.opening[1] && east[1] + east[3] < layout.service.rect[1],
  );
  for (const [a, b, c, d] of [layout.corridor, east, south, layout.passenger.rect, layout.service.rect]) {
    for (const id of flatIds) {
      const [X, Y, width, height] = layout.flats[id].rect;
      assert.ok(
        a + c <= X + 0.001 || X + width <= a + 0.001 || b + d <= Y + 0.001 || Y + height <= b + 0.001,
      );
    }
  }
});
test("All four projected plans land on the correct 3D hits at every residential level", () => {
  const v = createVolumes();
  for (const { number, base } of floors)
    for (const [w, h] of [
      [1280, 800],
      [390, 844],
      [900, 630],
      [460, 360],
    ]) {
      const pose = selectionPose(number, w / h, 0);
      const camera = new THREE.PerspectiveCamera(
        THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(0.285, (0.239 * h) / w))),
        w / h,
        0.3,
        650,
      );
      const centre = new THREE.Vector3(0, pose.y, 0);
      camera.position.setFromSphericalCoords(pose.r, pose.p, pose.a).add(centre);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      v.group.position.y = base;
      v.show(number, 1, null, null);
      v.group.updateMatrixWorld();
      const matrix = new THREE.Matrix4().fromArray(floorMatrix(camera, w, h, base));
      for (const id of flatIds) {
        const [x, y, d, g] = layout.flats[id].rect;
        const q = new THREE.Vector3(x - left + d / 2, y - top + g / 2, 0).applyMatrix4(matrix);
        const hit = new THREE.Raycaster();
        hit.setFromCamera(new THREE.Vector2((q.x * 2) / w - 1, 1 - (q.y * 2) / h), camera);
        assert.equal(hit.intersectObjects(v.meshes, false)[0].object.userData.id, id);
        const p = floorplates[id],
          actual = new THREE.Vector3(p.x, base + storey - 0.06, p.z).project(camera);
        approx(q.x, ((actual.x + 1) * w) / 2);
        approx(q.y, ((1 - actual.y) * h) / 2);
        for (const a of [x, x + d])
          for (const b of [y, y + g]) {
            const corner = new THREE.Vector3(a - left, b - top, 0).applyMatrix4(matrix);
            assert.ok(corner.x >= 0 && corner.y >= 0 && corner.x <= w && corner.y <= h);
          }
      }
    }
  v.dispose();
});
test("A flat returns to the selected view. New floor clicks restore the floating cutaway", () => {
  const { selectFloor, setModelView, dispatch, clearSelection } = useViewer.getState();
  selectFloor(7);
  for (const model of [true, false]) {
    setModelView(model);
    for (const id of flatIds) {
      dispatch({ type: "flat", id });
      dispatch({ type: "unfold" });
      dispatch({ type: "shot", index: 2 });
      dispatch({ type: "back" });
      dispatch({ type: "back" });
      assert.deepEqual(useViewer.getState().route, { step: "level", level: 7 });
      assert.equal(showingPlans(useViewer.getState()), !model);
    }
  }
  selectFloor(8);
  assert.equal(showingPlans(useViewer.getState()), false);
  selectFloor("ground");
  assert.equal(showingPlans(useViewer.getState()), false);
  useViewer.getState().setModelView(false);
  assert.equal(showingPlans(useViewer.getState()), true);
  clearSelection();
});
