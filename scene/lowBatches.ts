import { batchSite } from "./staticSite";
import * as T from "three";

// A render-only instance stream. Keep the real level meshes, matrices, materials,
// pickers and shadows intact. These four non-casters have no panelLevel shader.
// Split out the selected or highlighted level whenever its material diverges.
export function lowBatches(root: T.Object3D) {
  batchSite(root);
  const batches = new T.Group();
  batches.name = "Low tier instances";
  const levels = root.getObjectByName("Residences")!.children.filter((g) => g.userData.kind === "floor");
  const matrix = new T.Matrix4(),
    tint = new T.Color();
  const updates = ["Soffits", "Balcony LEDs", "Solar glass", "Occupied windows"].map((name) => {
    const parts = levels.map((g) => g.getObjectByName(name) as T.InstancedMesh).filter(Boolean);
    const first = parts[0];
    if (!first || parts.some((p) => p.castShadow || p.geometry !== first.geometry)) return () => {};
    const combined = new T.InstancedMesh(
      first.geometry,
      first.material,
      parts.reduce((n, p) => n + p.count, 0),
    );
    combined.name = "Shared " + name;
    combined.receiveShadow = first.receiveShadow;
    combined.frustumCulled = false;
    batches.add(combined);
    const signature = (p: T.InstancedMesh) => {
      const m = p.material as T.MeshStandardMaterial;
      return [
        m.opacity,
        m.transparent,
        m.emissiveIntensity,
        m.emissive?.r,
        m.emissive?.g,
        m.emissive?.b,
      ].join("/");
    };
    let last = "";
    return () => {
      const groups = new Map<string, T.InstancedMesh[]>();
      for (const p of parts) {
        if (!p.parent!.visible) continue;
        const key = signature(p);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(p);
      }
      if (!groups.size) {
        combined.visible = false;
        return;
      }
      const shared = Array.from(groups.values()).sort((a, b) => b.length - a.length)[0];
      shared.sort((a, b) => a.parent!.renderOrder - b.parent!.renderOrder);
      const key = shared
        .map((m) => m.id + ":" + m.parent!.position.y + ":" + m.parent!.renderOrder)
        .join(",");
      combined.visible = shared[0].parent!.visible;
      if (last === key) return;
      last = key;
      for (const p of parts) p.visible = !shared.includes(p);
      combined.material = shared[0].material;
      batches.renderOrder = shared[0].parent!.renderOrder;
      let i = 0;
      for (const part of shared) {
        for (let j = 0; j < part.count; j++) {
          part.getMatrixAt(j, matrix);
          matrix.elements[13] += part.parent!.position.y;
          combined.setMatrixAt(i, matrix);
          if (part.instanceColor) part.getColorAt(j, tint);
          else tint.set(0xffffff);
          combined.setColorAt(i++, tint);
        }
      }
      combined.count = i;
      combined.instanceMatrix.needsUpdate = true;
      if (combined.instanceColor) combined.instanceColor.needsUpdate = true;
    };
  });
  // The two guard geometries are shared by every level. Keep separate
  // streams for near and far LOD and a distinct packet per material state.
  const guards = new Map<T.BufferGeometry, T.Mesh[]>();
  for (const level of levels)
    for (const mesh of level.children)
      if (mesh instanceof T.Mesh && ["Distant railings", "Railings"].includes(mesh.name)) {
        const group = guards.get(mesh.geometry) ?? [];
        group.push(mesh);
        guards.set(mesh.geometry, group);
      }
  for (const [geometry, parts] of guards) {
    const first = parts[0];
    const stream = new T.InstancedMesh(geometry, first.material, parts.length);
    stream.frustumCulled = false;
    stream.name = "Shared " + first.name;
    stream.receiveShadow = first.receiveShadow;
    batches.add(stream);
    updates.push(() => {
      const candidates = parts.filter((p) => p.visible && p.parent!.visible);
      stream.visible = !!candidates.length;
      if (!stream.visible) return;
      const sample = candidates.find((p) => (p.material as T.Material).opacity === 0.15) ?? candidates[0];
      stream.material = sample.material;
      let n = 0;
      for (const p of candidates) {
        if ((p.material as T.Material).opacity !== (sample.material as T.Material).opacity) continue;
        p.visible = false;
        p.updateMatrix();
        matrix.copy(p.matrix);
        matrix.elements[13] += p.parent!.position.y;
        stream.setMatrixAt(n++, matrix);
      }
      stream.count = n;
      stream.instanceMatrix.needsUpdate = true;
    });
  }
  root.add(batches);
  return () => {
    for (const sync of updates) sync();
  };
}
