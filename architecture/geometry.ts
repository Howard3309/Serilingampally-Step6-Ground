import * as T from "three";

export type Point = [number, number, number];

export function randomSeed(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

// Perimeter follows the tangent points in counter-clockwise XZ order.
// The same contour sets out the slab edges, handrails, light reveals and fascias.
export function perimeter(w: number, d: number, r: number, n = 6) {
  const points: T.Vector2[] = [];
  for (let k = 0; k < 4; k++) {
    const cx = (k === 0 || k === 3 ? 1 : -1) * (w / 2 - r),
      cz = (k < 2 ? 1 : -1) * (d / 2 - r);
    for (let i = 0; i <= n; i++) {
      const a = ((k + i / n) * Math.PI) / 2;
      points.push(new T.Vector2(cx + r * Math.cos(a), cz + r * Math.sin(a)));
    }
  }
  return points;
}
export function plate(w: number, h: number, d: number, r: number, bevel = 0.018) {
  const b = Math.min(bevel, r * 0.5, h * 0.4);
  const pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  const rings = [
    [-h / 2, b],
    [-h / 2 + b, 0],
    [h / 2 - b, 0],
    [h / 2, b],
  ];
  for (let k = 0; k < rings.length; k++) {
    const [y, e] = rings[k],
      loop = perimeter(w - 2 * e, d - 2 * e, r - e);
    let s = 0;
    for (let j = 0; j <= loop.length; j++) {
      const p = loop[j % loop.length];
      if (j > 0) s += p.distanceTo(loop[j - 1]);
      const i = pos.length / 3;
      pos.push(p.x, y, p.y);
      uv.push(s, y + h / 2);
      if (k > 0 && j > 0) {
        const a = i - loop.length - 2;
        ix.push(a, i - 1, i, a, i, a + 1);
      }
    }
    if (k === 3) {
      for (const top of [-1, 1]) {
        const mid = pos.length / 3;
        pos.push(0, y * top, 0);
        uv.push(0, 0);
        for (let j = 0; j < loop.length; j++) {
          const p = loop[j],
            i = mid + j + 1,
            next = mid + ((j + 1) % loop.length) + 1;
          pos.push(p.x, top * y, p.y);
          uv.push(p.x, p.y);
          if (top > 0) ix.push(mid, next, i);
          else ix.push(mid, i, next);
        }
      }
    }
  }
  return fromArrays(pos, uv, ix);
}
function fromArrays(pos: number[], uv: number[], ix: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export function trim(w: number, d: number, r: number, height: number, thickness: number) {
  const a = perimeter(w, d, r),
    b = perimeter(w - 2 * thickness, d - 2 * thickness, r - thickness);
  const pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let j = 0; j < a.length; j++) {
    const i = j * 4,
      n = ((j + 1) % a.length) * 4;
    for (const p of [a[j], b[j]])
      for (const s of [-1, 1]) {
        pos.push(p.x, (s * height) / 2, p.y);
        uv.push(p.x, p.y);
      }
    ix.push(
      i,
      i + 1,
      n + 1,
      i,
      n + 1,
      n,
      i + 2,
      n + 2,
      n + 3,
      i + 2,
      n + 3,
      i + 3,
      i + 1,
      i + 3,
      n + 3,
      i + 1,
      n + 3,
      n + 1,
      i,
      n + 2,
      i + 2,
      i,
      n,
      n + 2,
    );
  }
  return fromArrays(pos, uv, ix);
}

// An open run, including curved ends, shared by the two LODs. Do not
// close the path across a terracotta blade or across the lift lobby.
export function railing(paths: T.Vector2[][], h: number, distant: boolean) {
  const pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  function strip(path: T.Vector2[], base: number, height: number, width: number) {
    let u = 0;
    for (const [k, p] of path.entries()) {
      const i = pos.length / 3;
      const tangent = path[Math.min(k + 1, path.length - 1)]
        .clone()
        .sub(path[Math.max(0, k - 1)])
        .normalize();
      if (k) u += p.distanceTo(path[k - 1]) / 0.127;
      for (const edge of distant ? [0] : [-0.5, 0.5]) {
        const x = p.x + tangent.y * width * edge,
          z = p.y - tangent.x * width * edge;
        pos.push(x, base, z, x, base + height, z);
        uv.push(u, 0, u, 1);
      }
      if (!k) continue;
      if (distant) ix.push(i - 2, i - 1, i, i - 1, i + 1, i);
      else
        for (const [a, b] of [
          [0, 1],
          [1, 3],
          [3, 2],
          [2, 0],
        ]) {
          ix.push(i + a - 4, i + b - 4, i + a, i + a, i + b - 4, i + b);
        }
    }
  }
  for (const path of paths) {
    if (distant) {
      strip(path, 0.028, h, 0.01);
      continue;
    }
    strip(path, h - 0.02, 0.042, 0.05);
    strip(path, 0.023, 0.033, 0.04);
    for (let j = 1; j < path.length; j++) {
      const p = path[j - 1],
        next = path[j];
      const n = Math.max(1, Math.round(p.distanceTo(next) / 0.127));
      for (let k = 0; k < n; k++) {
        const at = p.clone().lerp(next, k / n),
          i = pos.length / 3,
          sz = k % 10 === 0 ? 0.015 : 0.009;
        for (const [x, z] of [
          [-sz, -sz],
          [sz, -sz],
          [sz, sz],
          [-sz, sz],
        ]) {
          pos.push(at.x + x, 0.04, at.y + z, at.x + x, h, at.y + z);
          uv.push(0, 0, 1, 1);
        }
        for (let l = 0; l < 4; l++) {
          const a = i + l * 2,
            b = i + ((l + 1) % 4) * 2;
          ix.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
  }
  return fromArrays(pos, uv, ix);
}
export function frond() {
  const pos: number[] = [],
    uv: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    for (let j = -1; j <= 1; j++) {
      pos.push(j * 0.255, t * 0.42 - 0.68 * t * t - 0.09 * Math.abs(j), t);
      uv.push(j * 0.5 + 0.5, 1 - t);
      const a = i * 3 + j + 1;
      if (i > 0 && j > -1) ix.push(a - 4, a - 1, a, a - 4, a, a - 3);
    }
  }
  return fromArrays(pos, uv, ix);
}

export class ShapeLibrary {
  readonly geometries = new Map<string, T.BufferGeometry>();
  get(key: string, make: () => T.BufferGeometry) {
    let geometry = this.geometries.get(key);
    if (!geometry) {
      geometry = make();
      this.geometries.set(key, geometry);
    }
    return geometry;
  }
  get box() {
    return this.get("box", () => new T.BoxGeometry());
  }
  get plane() {
    return this.get("plane", () => new T.PlaneGeometry());
  }
  get column() {
    return this.get("column", () => new T.CylinderGeometry(0.5, 0.5, 1, 16));
  }
  rounded(w: number, h: number, d: number, r: number) {
    return this.get("round" + [w, h, d, r].join("/"), () => plate(w, h, d, r));
  }
  outline(w: number, d: number, r: number, h: number, t: number) {
    return this.get("trim" + [w, d, r, h, t].join("/"), () => trim(w, d, r, h, t));
  }
}
type Packet = {
  label: string;
  material: T.Material;
  geometry: T.BufferGeometry;
  cast: boolean;
  matrices: T.Matrix4[];
  colors: T.Color[];
};
const unit: Point = [1, 1, 1];
/** One set of draw calls per selectable assembly. Instance matrices are local to that assembly. */
export class Batch {
  private packets = new Map<string, Packet>();
  constructor(
    readonly shapes: ShapeLibrary,
    readonly root: T.Group,
  ) {}
  add(
    label: string,
    geometry: T.BufferGeometry,
    material: T.Material,
    position: Point,
    scale: Point = unit,
    rotation: Point | number = 0,
    tint: T.ColorRepresentation = 0xffffff,
    cast = true,
  ) {
    const key = geometry.uuid + material.uuid + cast;
    let packet = this.packets.get(key);
    if (!packet) {
      packet = { label, geometry, material, cast, matrices: [], colors: [] };
      this.packets.set(key, packet);
    }
    const orientation =
      typeof rotation === "number" ? new T.Euler(0, rotation, 0) : new T.Euler(...rotation, "YXZ");
    const m = new T.Matrix4()
      .makeRotationFromEuler(orientation)
      .scale(new T.Vector3(...scale))
      .setPosition(...position);
    packet.matrices.push(m);
    packet.colors.push(new T.Color(tint));
  }
  box(
    m: T.Material,
    at: Point,
    scale: Point,
    c: T.ColorRepresentation = 0xffffff,
    rot: Point | number = 0,
    cast = true,
  ) {
    this.add(m.name || "Details", this.shapes.box, m, at, scale, rot, c, cast);
  }
  finish() {
    this.packets.forEach(({ label, geometry, material, cast, matrices, colors }) => {
      const mesh = new T.InstancedMesh(geometry, material, matrices.length);
      mesh.name = label;
      mesh.castShadow = cast;
      mesh.receiveShadow = material.type !== "MeshBasicMaterial";
      const tint = colors.some((c) => c.getHex() !== 0xffffff);
      matrices.forEach((m, i) => {
        mesh.setMatrixAt(i, m);
        if (tint) mesh.setColorAt(i, colors[i]);
      });
      mesh.computeBoundingSphere();
      this.root.add(mesh);
    });
    this.packets.clear();
    return this.root;
  }
}
