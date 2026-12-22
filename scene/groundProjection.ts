import * as T from "three";
import { paper, scale, world } from "@/data/stilt";
import { loadedArt } from "./angled";
import { selectionPose } from "./viewpoints";

// Align the pick surface to either the visible design study or the measured
// stilt. A single gesture layer keeps capture even during the transition.
const [x, z] = world([paper[0], paper[1]]);
const y = 0.9;
const sheet = new T.Matrix4().set(-scale, 0, 0, x, 0, 0, scale, y, 0, -scale, 0, z, 0, 0, 0, 1);
const screen = new T.Matrix4(),
  point = new T.Vector3();
export function positionGround(camera: T.Camera, w: number, h: number, alpha: number, weight: number) {
  const surface = document.getElementById("ground-projection");
  if (!surface) return 0;
  const photo = loadedArt("ground");
  const mix = photo ? weight : 0;
  const usePhoto = mix > 0.001;
  if (surface.dataset.angled !== String(usePhoto)) {
    surface.dataset.angled = String(usePhoto);
    for (const polygon of surface.querySelectorAll<SVGPolygonElement>("polygon[data-model]")) {
      polygon.setAttribute("points", usePhoto ? polygon.dataset.photo! : polygon.dataset.model!);
    }
  }
  if (photo) photo.style.opacity = String(mix);
  if (usePhoto) {
    // Preserve the original framing and let wheel/pinch zoom scale the plate.
    // The origin carries the vertical pan of the software path.
    const pose = selectionPose("ground", w / h, 0);
    const centre = point.set(0, pose.y, 0);
    const zoom =
      (pose.r / camera.position.distanceTo(centre)) *
      camera.projectionMatrix.elements[5] *
      Math.max(0.285, (0.239 * h) / w);
    centre.project(camera);
    const directory = w > 1030 && h > 680;
    const width = Math.min(w * (directory ? 0.66 : w > 800 ? 0.8 : 1.018), h * 1.14) * zoom;
    const height = (width * 2982) / 4096;
    const left = w * (directory ? 0.455 : 0.5) - width / 2;
    const top = h * (0.475 - centre.y / 2) - height / 2;
    surface.style.transform =
      "translate3d(" + left + "px," + top + "px,0) scale(" + width / paper[2] + "," + height / paper[3] + ")";
    surface.style.opacity = String(alpha);
    surface.style.visibility = alpha > 0.03 ? "visible" : "hidden";
    return mix;
  }
  const a = screen
    .set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 0, 0, 0, 0, 0, 1)
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
    .multiply(sheet).elements;
  const den = a[15];
  if (den <= 0) {
    surface.style.visibility = "hidden";
    return 0;
  }
  for (let i = 0; i < 16; i++) a[i] /= den;
  a[2] = a[6] = a[8] = a[9] = a[11] = a[14] = 0;
  a[10] = 1;
  const opacity = alpha * T.MathUtils.smoothstep(camera.position.y - y, 0, 15);
  surface.style.transform = "matrix3d(" + a.join(",") + ")";
  surface.style.opacity = String(opacity);
  surface.style.visibility = opacity > 0.03 ? "visible" : "hidden";
  return 0;
}
