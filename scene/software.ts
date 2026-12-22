import * as T from "three";
import type { Packets } from "@/architecture/kit";

// CPU path for the WebGL-disabled viewer. Rasterise the actual cut geometry
// with a per-pixel depth buffer. Round details use a hexagonal cross-section.
const scratch = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export function drawSections(
  ctx: CanvasRenderingContext2D,
  camera: T.Camera,
  active: Packets[],
  base: number,
  ghost = false,
) {
  const c = ctx.canvas;
  const buffer = scratch.get(c) ?? document.createElement("canvas");
  scratch.set(c, buffer);
  const k = Math.min(1, 1360 / Math.max(c.width, c.height)),
    w = Math.round(c.width * k),
    h = Math.round(c.height * k);
  if (buffer.width !== w || buffer.height !== h) {
    buffer.width = w;
    buffer.height = h;
  }
  const off = buffer.getContext("2d")!,
    image = off.createImageData(w, h),
    pixels = image.data,
    depth = new Float32Array(w * h).fill(1);
  const matrix = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const points = Array.from({ length: 12 }, () => new T.Vector3());
  let opacity = 255,
    color = 0;
  function triangle(a: T.Vector3, b: T.Vector3, d: T.Vector3, s: number) {
    const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, d.x))),
      x1 = Math.min(w - 1, Math.floor(Math.max(a.x, b.x, d.x)));
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, d.y))),
      y1 = Math.min(h - 1, Math.floor(Math.max(a.y, b.y, d.y)));
    if (x0 > x1 || y0 > y1) return;
    const det = (b.y - d.y) * (a.x - d.x) + (d.x - b.x) * (a.y - d.y);
    if (Math.abs(det) < 1e-7) return;
    const ax = (b.y - d.y) / det,
      bx = (d.y - a.y) / det,
      ay = (d.x - b.x) / det,
      by = (a.x - d.x) / det;
    for (let y = y0; y <= y1; y++) {
      let u = (x0 - d.x) * ax + (y - d.y) * ay,
        v = (x0 - d.x) * bx + (y - d.y) * by;
      for (let x = x0; x <= x1; x++, u += ax, v += bx) {
        if (u < 0 || v < 0 || u + v > 1) continue;
        const i = y * w + x,
          z = d.z + u * (a.z - d.z) + v * (b.z - d.z);
        if (z > depth[i] || z < -1) continue;
        depth[i] = z;
        pixels[i * 4] = (color >> 16) * s;
        pixels[i * 4 + 1] = ((color >> 8) & 255) * s;
        pixels[i * 4 + 2] = (color & 255) * s;
        pixels[i * 4 + 3] = opacity;
      }
    }
  }
  for (const pack of active) {
    const u = pack.uniforms;
    if (!u.fade.value) continue;
    for (const p of pack.kit.parts) {
      const zone = pack.ids.indexOf(p.zone) + 1;
      const lift = ghost ? 0 : pack.group.position.y + u.lifts.value[zone];
      if (p.kind === 11 && lift < 0.01) continue;
      opacity = 255 * (ghost ? 0.15 : u.alpha.value[zone]) * u.fade.value;
      color = p.kind === 7 && lift > 0.1 ? 0xffbb60 : p.color;
      const n = p.kind === 2 || p.kind === 3 ? 6 : 4,
        cs = Math.cos(p.r),
        sn = Math.sin(p.r);
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI) / 3,
          l = p.w * 0.5 * (n === 6 ? Math.cos(a) : i === 1 || i === 2 ? 1 : -1),
          d = p.d * 0.5 * (n === 6 ? Math.sin(a) : i > 1 ? 1 : -1);
        for (let j = 0; j <= 1; j++) {
          const point = points[i + n * j]
            .set(p.x + l * cs + d * sn, base + lift + p.y + j * p.h, p.z + d * cs - l * sn)
            .applyMatrix4(matrix);
          point.x = ((1 + point.x) * w) / 2;
          point.y = ((1 - point.y) * h) / 2;
        }
      }
      const light = u.night.value ? 0.72 : 1;
      for (let i = 0; i < n; i++) {
        const b = (i + 1) % n;
        if (i > 0 && b > 0) triangle(points[n], points[n + i], points[n + b], light);
        const shade = light * (i % 2 ? 0.72 : 0.81);
        triangle(points[i], points[i + n], points[b], shade);
        triangle(points[b], points[i + n], points[b + n], shade);
      }
    }
  }
  off.putImageData(image, 0, 0);
  ctx.drawImage(buffer, 0, 0, c.width, c.height);
}
