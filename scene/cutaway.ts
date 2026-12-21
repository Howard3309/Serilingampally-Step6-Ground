import * as T from "three";
import { Spring } from "@/architecture/selection";
import { positionGround } from "./groundProjection";
import { isBasement, type Level } from "@/data/levels";

// Cross-fade the original site and a single drawing plane. The depth of
// neither basement is given. Never translate one by a guessed storey height.
export function section(root: T.Object3D) {
  const site = root.getObjectByName("Site");
  // The site uses the same source bank as the isolated level materials.
  // Mutating that bank would zero the opacity of the cutaway itself.
  const copies = new Map<T.Material, T.Material>();
  function copy(base: T.Material) {
    if (!copies.has(base)) {
      const local = base.clone();
      local.onBeforeCompile = base.onBeforeCompile;
      local.customProgramCacheKey = base.customProgramCacheKey;
      local.transparent = true;
      local.depthWrite = false;
      copies.set(base, local);
    }
    return copies.get(base)!;
  }
  const parts: { mesh: T.Mesh; original: T.Material | T.Material[]; fading: T.Material | T.Material[] }[] =
    [];
  site?.traverse((n) => {
    if (n instanceof T.Mesh)
      parts.push({
        mesh: n,
        original: n.material,
        fading: Array.isArray(n.material) ? n.material.map(copy) : copy(n.material),
      });
  });
  const fade = new Spring(0),
    cut = new Spring(0);
  const walls =
    root
      .getObjectByName("Ground")
      ?.children.filter((n) =>
        ["Ground walls", "Ground glazing", "Piers", "Bronze reveals", "Ground doors"].includes(n.name),
      ) ?? [];

  function update(level: Level | null, dt: number, camera: T.Camera, w: number, h: number) {
    const a = fade.advance(isBasement(level) ? 1 : 0, dt, 16),
      b = cut.advance(level === "ground" ? 1 : 0, dt, 16);
    if (site) {
      site.visible = fade.value !== 1;
      for (const { mesh, original, fading } of parts) mesh.material = fade.value > 0 ? fading : original;
      if (fade.value > 0) for (const [base, local] of copies) local.opacity = base.opacity * (1 - fade.value);
    }
    // Reduce the presentation height of the wall layer only in section mode.
    // The source extrusion and the footprint never change.
    for (const mesh of walls) mesh.scale.y = 1 - 0.87 * cut.value;
    if (level === "ground") {
      camera.updateMatrixWorld();
      positionGround(camera, w, h, cut.value);
    }
    return a || b;
  }
  return update;
}
