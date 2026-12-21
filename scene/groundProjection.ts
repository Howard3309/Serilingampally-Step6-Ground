import * as T from "three";
import { paper, scale, world } from "@/data/stilt";

// The same projective transform drives the textured plate and all its hit areas.
// The plane sits just above the lowered section walls, in metres in tower space.
const [x, z] = world([paper[0], paper[1]]);
const y = 0.9;
const sheet = new T.Matrix4().set(-scale, 0, 0, x, 0, 0, scale, y, 0, -scale, 0, z, 0, 0, 0, 1);
const screen = new T.Matrix4();
export function positionGround(camera: T.Camera, w: number, h: number, alpha: number) {
  const surface = document.getElementById("ground-projection");
  if (!surface) return;
  const a = screen
    .set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 0, 0, 0, 0, 0, 1)
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
    .multiply(sheet).elements;
  const den = a[15];
  if (den <= 0) {
    surface.style.visibility = "hidden";
    return;
  }
  for (let i = 0; i < 16; i++) a[i] /= den;
  a[2] = a[6] = a[8] = a[9] = a[11] = a[14] = 0;
  a[10] = 1;
  const opacity = alpha * T.MathUtils.smoothstep(camera.position.y - y, 0, 15);
  surface.style.transform = "matrix3d(" + a.join(",") + ")";
  surface.style.opacity = String(opacity);
  surface.style.visibility = opacity > 0.03 ? "visible" : "hidden";
}
