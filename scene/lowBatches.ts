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
        const key = signature(p);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(p);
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
  root.add(batches);
  return () => {
    for (const sync of updates) sync();
  };
}
