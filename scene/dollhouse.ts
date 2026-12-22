import * as T from "three";
import { flatIds, floorplates, residences, isBasement, type FlatId, type Level } from "@/data/flats";
import { zones } from "@/data/common";
import { basementXZ } from "@/data/basement";
import { origin, scale } from "@/data/stilt";
import { Spring, levelBase } from "@/architecture/selection";
import { buildPackets, type Packets, type Pt, Kit } from "@/architecture/kit";
import { parking, parkingTargets, bridge, stiltRooms, contains } from "@/architecture/sectionRooms";
import { loadFlat, modelPath, procedural } from "@/architecture/flatLoader";
import { useViewer } from "@/lib/viewer";

import { positionGround } from "./groundProjection";
import { loadedArt, photographicWeight, positionFlat } from "./angled";
import { positionLabels } from "./volumes";
export const isCut = (level: Level | null) => level !== null && level !== "terrace";
export const scenePose = (floor: Level | null, id: FlatId | null, aspect: number) => {
  const f = id && floorplates[id];
  return f && typeof floor === "number"
    ? {
        x: f.x,
        z: f.z,
        y: levelBase(floor) + 0.63,
        a: -Math.PI,
        p: Math.PI / 4,
        r: aspect < 0.84 ? 44 : Math.max(37, f.depth * 2.13),
      }
    : null;
};
export function roomPoints(id: FlatId) {
  // Local trace coordinates of the spaces in the order of the existing photos.
  const f = floorplates[id],
    n = id === "A3" || id === "A2" ? 45 : 0,
    d = id === "A3" ? 415 : n ? 386 : 381;
  const centres: Pt[] =
    id === "A3"
      ? [
          [78, 144],
          [150, 264],
          [46, 330],
          [25, 215],
          [98, 48],
          [245, 50],
          [204, 209],
          [146, 346],
        ]
      : id === "A4"
        ? [
            [143, 239],
            [248, 140],
            [43, 302],
            [25, 199],
            [98, 48],
            [245, 50],
            [205, 192],
            [139, 329],
          ]
        : [
            [107, 138],
            [193, 228],
            [98, 286],
            [77, 205],
            [142, 48],
            [290, 46],
            [263, 198],
            [191, 309],
          ];
  return residences[id].shots.map((_, i) => {
    const [x, z] = centres[i];
    return new T.Vector3(f.x + (0.5 - x / 345) * f.width, 1.2, f.z + (0.5 - (z + n) / d) * f.depth);
  });
}
const marker = new T.Vector3();
function pins(camera: T.Camera, w: number, h: number, id: FlatId, base: number) {
  const points = roomPoints(id),
    pad = w < 580 ? 29 : 37;
  const pixels = points.map((p) => {
    marker.copy(p);
    marker.y += base;
    marker.project(camera);
    return new T.Vector2(((marker.x + 1) * w) / 2, ((1 - marker.y) * h) / 2);
  });
  for (let pass = 0; pass < 6; pass++)
    for (const [i, p] of pixels.entries())
      for (const q of pixels.slice(i + 1)) {
        const d = p.distanceTo(q);
        if (d >= pad) continue;
        const dy = (p.y > q.y ? 1 : -1) * (pad - d) * 0.55;
        p.y += dy;
        q.y -= dy;
      }
  pixels.forEach((p, i) => {
    const pin = document.getElementById("space-pin-" + i);
    if (!pin) return;
    pin.style.visibility = "visible";
    pin.style.transform = "translate3d(" + p.x + "px," + p.y + "px,0) translate(-50%,-50%)";
  });
}
export function hitShared(x: number, z: number, level: Level | null) {
  if (level === "ground") {
    const p: Pt = [origin[0] - x / scale, origin[1] - z / scale];
    return zones.find((a) => contains(p, a.polygon))?.id;
  }
  if (isBasement(level)) {
    return parkingTargets.find(({ box: [u, v, r, b] }) => {
      const [X, Z] = basementXZ([u, v]),
        [R, B] = basementXZ([r, b]);
      return x <= X && x >= R && z <= Z && z >= B;
    })?.id;
  }
}
export function createDollhouse(invalidate: () => void, root?: T.Object3D) {
  const group = new T.Group();
  group.name = "Selected cutaway";
  group.renderOrder = 3500;
  // Render the solid section after the lifted translucent shells. Reset depth
  // exactly once, then retain depth writes across every item in the section.
  const gate = new T.Mesh(
    new T.PlaneGeometry(0.001, 0.001),
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, colorWrite: false }),
  );
  gate.name = "Section depth";
  gate.frustumCulled = false;
  gate.renderOrder = -10;
  gate.onBeforeRender = (renderer) => renderer.clearDepth();
  group.add(gate);
  const models = new Map<string, Packets>(),
    custom = new Map<FlatId, T.Group>();
  const lifts = new Map<string, Spring>(),
    dims = new Map<string, Spring>();
  const reveal = new Spring(0);
  let upper: T.Group | undefined, upperMat: T.ShaderMaterial | undefined;
  // B1 above B2 uses the same vehicle and structural instance buffers. It
  // follows its own LevelMotion and never takes on the hovered bay's lift.
  function parkingAbove(level: Level | null) {
    const pack = models.get("Parking");
    if (level === "basement-2" && root && pack && !upper) {
      upper = new T.Group();
      upper.name = "Lifted B1";
      upper.renderOrder = 2900;
      upperMat = (pack.group.children[0] as T.Mesh<T.BufferGeometry, T.ShaderMaterial>).material.clone();
      upperMat.uniforms.lifts.value = new Float32Array(64);
      upperMat.uniforms.alpha.value = new Float32Array(64).fill(1);
      upperMat.uniforms.fade.value = 0.15;
      for (const mesh of pack.group.children)
        if (mesh instanceof T.InstancedMesh) {
          const clone = new T.InstancedMesh(mesh.geometry, upperMat, mesh.count);
          clone.instanceMatrix = mesh.instanceMatrix;
          clone.instanceColor = mesh.instanceColor;
          clone.frustumCulled = false;
          upper.add(clone);
        }
      group.add(upper);
    }
    if (upper) {
      upper.visible = level === "basement-2";
      upper.position.y =
        root?.getObjectByName("Residences")?.children.find((m) => m.userData.kind === "basement")?.position
          .y ?? 0;
    }
  }
  let current = "",
    disposed = false,
    active: Packets[] = [];
  const acquire = (key: string, make: () => Kit, ids: string[]) => {
    let pack = models.get(key);
    if (pack) return pack;
    pack = buildPackets(make(), key, ids);
    models.set(key, pack);
    group.add(pack.group);
    if (root && flatIds.includes(key as FlatId) && modelPath(key as FlatId)) {
      const id = key as FlatId;
      void loadFlat(id).then((model) => {
        if (disposed || model.type !== "glb") return;
        const f = floorplates[id];
        const outline = new T.LineLoop(
          new T.BufferGeometry().setFromPoints(
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([x, z]) => new T.Vector3(f.x + (x * f.width) / 2, 0.1, f.z + (z * f.depth) / 2)),
          ),
          new T.LineBasicMaterial({ color: 0xffc378, transparent: true, depthWrite: false }),
        );
        outline.name = "Hover trim";
        outline.renderOrder = 19;
        model.group.add(outline);
        custom.set(id, model.group);
        group.add(model.group);
        invalidate();
      });
    }
    return pack;
  };
  function update(camera: T.Camera, w: number, h: number, dt: number, base?: number) {
    const state = useViewer.getState(),
      level = state.selectedFloor,
      flat = state.selectedFlat;
    const kind =
      typeof level === "number"
        ? "rooms"
        : level === "ground"
          ? "ground"
          : isBasement(level)
            ? "parking"
            : "";
    if (!kind) {
      group.visible = false;
      current = "";
      reveal.value = 0;
      reveal.velocity = 0;
      return false;
    }
    if (kind !== current) {
      current = kind;
      active =
        kind === "rooms"
          ? [...flatIds.map((id) => acquire(id, () => procedural(id), [id])), acquire("Passage", bridge, [])]
          : kind === "ground"
            ? [
                acquire(
                  "Common areas",
                  () => stiltRooms(),
                  zones.map((z) => z.id),
                ),
              ]
            : [
                acquire(
                  "Parking",
                  parking,
                  parkingTargets.map((z) => z.id),
                ),
              ];
      models.forEach((p) => {
        p.group.visible = active.includes(p);
      });
      lifts.clear();
      dims.clear();
    }
    const y = base ?? levelBase(level!);
    group.position.y = y;
    group.visible = true;
    parkingAbove(level);
    let running = reveal.advance(1, dt, 12);
    const hover = flat ? null : kind === "rooms" ? state.hoveredFlat : state.hoveredSpace;
    const step = (map: Map<string, Spring>, key: string, to: number, initial: number) => {
      if (!map.has(key)) map.set(key, new Spring(initial));
      const s = map.get(key)!;
      if (s.advance(to, dt, 16)) running = true;
      return s.value;
    };
    const shot =
      !flat &&
      state.modelView &&
      state.route.step === "level" &&
      (kind === "ground" || (kind === "rooms" && flatIds.every((id) => loadedArt(id))))
        ? photographicWeight(camera, level!)
        : 0;
    const stiltArt = kind === "ground" ? positionGround(camera, w, h, reveal.value, shot) : 0;
    for (const pack of active) {
      const u = pack.uniforms;
      u.fade.value = reveal.value * (1 - stiltArt);
      u.night.value = state.night ? 1 : 0;
      if (pack.group.name === "Passage") u.alpha.value[0] = step(dims, "passage", flat ? 0.15 : 1, 1);
      for (const [j, id] of pack.ids.entries()) {
        const lift = step(lifts, id, hover === id ? 0.6 : 0, 0),
          alpha = step(dims, id, flat && flat !== id ? 0.15 : hover && hover !== id ? 0.78 : 1, 1);
        u.lifts.value[j + 1] = lift;
        u.alpha.value[j + 1] = alpha;
        if (kind === "rooms") {
          pack.group.position.y = lift;
          u.raise.value = lift;
          // A flat moves as one actual group. Multi-zone decks use GPU instancing.
          u.lifts.value[j + 1] = 0;
          pack.group.userData.lift = lift;
          pack.group.userData.opacity = alpha;
          const mix = positionFlat(camera, w, h, id as FlatId, y, lift, alpha, shot * reveal.value);
          u.fade.value = reveal.value * (1 - mix);
          pack.group.visible = !custom.has(id as FlatId) && mix < 1;
        }
      }
    }
    custom.forEach((g, id) => {
      const blend = models.get(id)?.uniforms.fade.value ?? 1;
      g.visible = kind === "rooms" && blend > 0;
      g.position.y = lifts.get(id)?.value ?? 0;
      g.traverse((n) => {
        if (n instanceof T.LineLoop && n.name === "Hover trim") {
          n.visible = g.position.y > 0;
          n.material.opacity = g.position.y / 0.6;
        }
        if (n instanceof T.Mesh)
          for (const m of [n.material].flat())
            m.opacity = m.userData.originalOpacity * (dims.get(id)?.value ?? 1) * blend;
      });
    });
    if (kind === "rooms") {
      if (flat) pins(camera, w, h, flat, y + (lifts.get(flat)?.value ?? 0));
      else positionLabels(camera, w, h, y, reveal.value);
    }
    return running;
  }
  return {
    group,
    update,
    active: () => active,
    dispose() {
      disposed = true;
      upperMat?.dispose();
      upper?.children.forEach((m) => {
        if (m instanceof T.InstancedMesh) m.dispose();
      });
      models.forEach((p) => p.dispose());
      gate.material.dispose();
      gate.geometry.dispose();
      custom.forEach((g) =>
        g.traverse((n) => {
          if (n instanceof T.Mesh || n instanceof T.LineLoop) {
            n.geometry.dispose();
            for (const m of [n.material].flat()) {
              for (const t of Object.values(m)) if (t instanceof T.Texture) t.dispose();
              m.dispose();
            }
          }
        }),
      );
    },
  };
}
