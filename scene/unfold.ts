import * as T from "three";
import { floorplates, floors } from "@/data/flats";
import { damped } from "@/lib/motion";
import type { Detail } from "@/lib/navigation";

// CSS can keep the source aspect, device-pixel text and accessible buttons
// without a second GPU texture. Map the sheet onto the projected plane
// during the flight. Remove the transform at rest for native image sampling.
export function sheetPose(camera: T.PerspectiveCamera, { id, level }: Detail) {
  const plate = floorplates[id],
    record = floors[level - 1];
  const element = document.getElementById("plan-" + id);
  if (!element) return;
  const stage = element.parentElement!.getBoundingClientRect();
  const w = element.offsetWidth,
    h = element.offsetHeight;
  if (!w || !h) return;
  const cx = stage.left + element.offsetLeft + w / 2,
    cy = stage.top + element.offsetTop + h / 2;
  const y = record.base + record.height;
  const px = Math.min(plate.width / w, plate.depth / h);
  const distance = (innerHeight * px) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  const pos = new T.Vector3(plate.x, y, plate.z);
  const target = pos.clone().add(new T.Vector3((cx - innerWidth / 2) * px, 0, (cy - innerHeight / 2) * px));
  return { element, pos, target, distance, px, cx, cy };
}
export function alignSheet(camera: T.PerspectiveCamera, s: NonNullable<ReturnType<typeof sheetPose>>) {
  camera.updateMatrixWorld();
  // Offset is relative to the centre of the untransformed DOM sheet. Its
  // right and down directions correspond to model -X and -Z respectively.
  const { element, pos, px, cx, cy } = s;
  const local = new T.Matrix4().set(-px, 0, 0, pos.x, 0, 0, px, pos.y, 0, -px, 0, pos.z, 0, 0, 0, 1);
  const screen = new T.Matrix4().set(
    innerWidth / 2,
    0,
    0,
    innerWidth / 2 - cx,
    0,
    -innerHeight / 2,
    0,
    innerHeight / 2 - cy,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
  );
  const m = screen.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(local);
  element.style.transform = "matrix3d(" + m.elements.join(",") + ")";
}
export function unfoldCamera(
  camera: T.PerspectiveCamera,
  s: NonNullable<ReturnType<typeof sheetPose>>,
  start: { target: T.Vector3; offset: T.Spherical },
  fraction: number,
) {
  const t = damped(fraction),
    a = start.offset.theta;
  const angle = a + Math.atan2(Math.sin(Math.PI - a), Math.cos(Math.PI - a)) * t;
  const centre = start.target.clone().lerp(s.target, t);
  camera.position
    .setFromSphericalCoords(
      T.MathUtils.lerp(start.offset.radius, s.distance, t),
      T.MathUtils.lerp(start.offset.phi, 0.00001, t),
      angle,
    )
    .add(centre);
  camera.lookAt(centre);
  if (fraction >= 1) s.element.style.transform = "";
  else alignSheet(camera, s);
}
