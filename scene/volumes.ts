import * as T from "three";
import layout from "@/data/typical-layout.json";
import { flatCentre } from "@/architecture/selection";
import { floorplates, flatIds, flatsForFloor } from "@/data/flats";
import { wing, storey, halfX, corridor } from "@/data/project";

// Invisible boxes keep ray hits on all four residences without a draw call.
export function createVolumes() {
  const group = new T.Group();
  group.visible = false;
  group.name = "Flat overlays";
  group.renderOrder = 1000;
  const geometry = new T.BoxGeometry(wing.width + 0.14, storey + 0.02, wing.depth + 0.14);
  const meshes = flatIds.map((id) => {
    const mat = new T.MeshBasicMaterial({ visible: false });
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.copy(flatCentre(id));
    mesh.scale.z = (floorplates[id].depth + 0.14) / (wing.depth + 0.14);
    mesh.name = "Unit_" + id;
    mesh.userData = { kind: "flat", id };
    group.add(mesh);
    return mesh;
  });
  let floor = -1;
  function show(number: number, alpha: number, _hover?: string | null, _selected?: string | null) {
    group.visible = alpha > 0.0001;
    if (!group.visible || floor === number) return;
    const flats = flatsForFloor(number);
    meshes.forEach((mesh, index) => {
      mesh.userData = { kind: "flat", ...flats[index] };
    });
    floor = number;
  }
  return {
    group,
    meshes,
    show,
    dispose() {
      geometry.dispose();
      meshes.forEach((n) => n.material.dispose());
    },
  };
}

const point = new T.Vector3();
const local = new T.Matrix4(),
  screen = new T.Matrix4();
// The apartment buttons and the artwork use the same Camera as the 3D scene.
// This homography maps PDF north to +Z, left to +X, with the deck at the
// upper face of the original flat pick volumes. No new WebGL passes.
export function floorMatrix(camera: T.Camera, width: number, height: number, base: number) {
  const scale = corridor / layout.corridor[2];
  local.set(
    -scale,
    0,
    0,
    halfX,
    0,
    0,
    scale,
    base + storey - 0.06,
    0,
    -scale,
    0,
    wing.gap / 2 + wing.eastDepth,
    0,
    0,
    0,
    1,
  );
  screen.set(width / 2, 0, 0, width / 2, 0, -height / 2, 0, height / 2, 0, 0, 0, 0, 0, 0, 0, 1);
  const a = screen
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
    .multiply(local).elements;
  const den = a[15] || 1;
  for (let i = 0; i < 16; i++) a[i] /= den;
  a[2] = a[6] = a[8] = a[9] = a[11] = a[14] = 0;
  a[10] = 1;
  return a;
}

export function positionLabels(camera: T.Camera, width: number, height: number, base: number, alpha: number) {
  const sheet = document.getElementById("floor-projection");
  if (sheet) {
    const a = floorMatrix(camera, width, height, base);
    sheet.style.transform = "matrix3d(" + a.join(",") + ")";
    sheet.style.opacity = String(alpha * T.MathUtils.smoothstep(camera.position.y - base - storey, 0, 15));
  }
  const p = flatIds.map((id) => {
    const node = document.querySelector<HTMLElement>(".marker-anchor#anchor-" + id);
    point.copy(flatCentre(id));
    point.z = Math.sign(point.z) * (wing.gap / 2 - 1.32);
    point.x = Math.sign(point.x) * 12.48;
    point.y = base + storey - 0.06;
    point.project(camera);
    return { node, x: (point.x + 1) * width * 0.5, y: (1 - point.y) * height * 0.5, z: point.z };
  });
  // At street level, two labels can project onto the same point. Space
  // them vertically without changing their 3D pick areas.
  const mobile = width <= 800 || height < 584;
  const minW = mobile ? 56 : 114,
    minH = mobile ? 42 : 44;
  for (let pass = 0; pass < 4; pass++)
    for (let i = 0; i < 4; i++)
      for (let j = i + 1; j < 4; j++) {
        const a = p[i],
          b = p[j],
          dy = b.y - a.y;
        if (Math.abs(a.x - b.x) < minW && Math.abs(dy) < minH) {
          const diff = (minH - Math.abs(dy)) * 0.51 * (dy >= 0 ? 1 : -1);
          a.y -= diff;
          b.y += diff;
        }
      }
  for (const { node, x, y, z } of p) {
    if (!node) continue;
    const visible = z > 0 && z < 1 && x > 0 && x < width && y > 0 && y < height && alpha > 0.02;
    node.style.visibility = visible ? "visible" : "hidden";
    node.style.opacity = String(alpha);
    node.style.transform =
      "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0) translate(-50%,-50%)";
    if (visible && node.dataset.active === "true") placeTooltip(node);
  }
}

// Only reflow the tooltip on a camera frame or a change of selected flat.
export function placeTooltip(anchor: HTMLElement) {
  const card = anchor.querySelector<HTMLElement>("[role=tooltip]");
  if (!card) return;
  const rect = anchor.getBoundingClientRect(),
    w = card.offsetWidth;
  const dx = Math.min(innerWidth - w - 12, Math.max(12, rect.left + rect.width / 2 - w / 2)) - rect.left;
  card.style.left = dx + "px";
  card.dataset.below = String(rect.top - card.offsetHeight < 18);
}
