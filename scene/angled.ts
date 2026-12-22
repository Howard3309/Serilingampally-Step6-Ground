import * as T from "three";
import { type FlatId, flatIds, floorplates, type Level } from "@/data/flats";
import { openingAngle } from "./viewpoints";

// The perspective is already in the photos. Only translate and uniformly scale
// the cutouts at their capture angle, then hand off to the instanced interiors.
// This avoids a second perspective transform and leaves 360° orbit fully 3D.
const look = new T.Vector3();
export function photographicWeight(camera: T.Camera, level: Level) {
  camera.getWorldDirection(look);
  const angle = openingAngle(level);
  const cosine = -(look.y + look.x * Math.sin(angle) + look.z * Math.cos(angle)) * Math.SQRT1_2;
  return T.MathUtils.smoothstep(cosine, Math.cos((7 * Math.PI) / 180), Math.cos((0.4 * Math.PI) / 180));
}

export function loadedArt(id: FlatId | "ground") {
  const picture = document.getElementById("angle-" + id);
  const image = picture?.querySelector("img");
  return image?.dataset.decoded === "true" && image.complete && image.naturalWidth > 0 ? picture : null;
}

// Traced top-left, top-right, bottom-left and bottom-right x coordinates
// and vertical limits, in the 1402 x 1122 source frame used for masking.
const edges = {
  A1: [153, 1196, 103, 1269, 98, 1079],
  A2: [140, 1260, 94, 1318, 71, 1112],
  A3: [180, 1222, 143, 1308, 56, 1108],
  A4: [162, 1203, 109, 1295, 67, 1079],
};
const point = new T.Vector3();
const regions = new WeakMap<HTMLElement, { left: number; top: number; scale: number; rise: number }>();

export function positionFlat(
  camera: T.Camera,
  w: number,
  h: number,
  id: FlatId,
  y: number,
  lift: number,
  dim: number,
  amount: number,
) {
  const node = loadedArt(id);
  if (!node) return 0;
  node.style.opacity = String(amount);
  node.style.visibility = amount > 0 ? "visible" : "hidden";
  if (!amount) return 0;
  const f = floorplates[id];
  const [a, b, c, d, e, g] = edges[id];
  const halfWidth = (b - a + d - c) / 4;
  point.set(f.x, y + 0.75, f.z).project(camera);
  const cx = ((point.x + 1) * w) / 2,
    cy = ((1 - point.y) * h) / 2;
  point.set(f.x + f.width / 2, y + 0.75, f.z).project(camera);
  const scale = Math.abs(((point.x + 1) * w) / 2 - cx) / halfWidth;
  point.set(f.x, y + 0.75 + lift, f.z).project(camera);
  const rise = cy - ((1 - point.y) * h) / 2;
  const left = cx - ((a + b + c + d) * scale) / 4;
  const top = cy - ((e + g) * scale) / 2;
  regions.set(node, { left, top, scale, rise });
  node.style.width = 1402 * scale + "px";
  node.style.transform = "translate3d(" + left + "px," + (top - rise) + "px,0)";
  node.style.setProperty("--exposure", String(dim));
  node.dataset.raised = String(lift > 0.01);
  return amount;
}

// Query the mask rather than the much taller picking proxy at the exact
// photo angle. Include the unraised position so its bottom edge cannot flutter.
export function photoHit(x: number, y: number) {
  for (const id of flatIds) {
    const node = document.getElementById("angle-" + id);
    if (!node || Number(node.style.opacity) < 0.5) continue;
    const bounds = regions.get(node);
    if (!bounds) continue;
    const { left, top, scale, rise } = bounds;
    const [a, b, c, d, e, g] = edges[id];
    const v = (y - top) / scale,
      u = (x - left) / scale;
    if (v < e - rise / scale || v > g) continue;
    const t = T.MathUtils.clamp((v - e) / (g - e), 0, 1);
    if (u >= T.MathUtils.lerp(a, c, t) && u <= T.MathUtils.lerp(b, d, t)) return id;
  }
}
