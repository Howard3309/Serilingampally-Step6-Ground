import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The street lights and the entry portal are fixed but use several profiles.
// Bake their transforms and instance tints into one draw per matching finish.
// Animated barriers, selectable levels and their material banks stay separate.
export function batchSite(root: T.Object3D) {
  const site = root.getObjectByName("Site");
  if (!site || site.getObjectByName("Fixed site finishes")) return;
  site.updateWorldMatrix(true, true);
  const inverse = site.matrixWorld.clone().invert();
  const packets = new Map<T.Material, T.InstancedMesh[]>();
  site.traverse((mesh) => {
    if (!(mesh instanceof T.InstancedMesh) || !mesh.castShadow || Array.isArray(mesh.material)) return;
    const mat = mesh.material;
    if (mat.name !== "Graphite" && mat.name !== "Recessed lighting") return;
    if (!packets.has(mat)) packets.set(mat, []);
    packets.get(mat)!.push(mesh);
  });
  const fixed = new T.Group();
  fixed.name = "Fixed site finishes";
  for (const [material, parts] of packets) {
    if (parts.length < 2) continue;
    const geometries: T.BufferGeometry[] = [];
    const matrix = new T.Matrix4(),
      tint = new T.Color();
    for (const mesh of parts) {
      const local = inverse.clone().multiply(mesh.matrixWorld);
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        geo.applyMatrix4(matrix.premultiply(local));
        tint.set(0xffffff);
        if (mesh.instanceColor) mesh.getColorAt(i, tint);
        const rgb = new T.BufferAttribute(new Float32Array(geo.getAttribute("position").count * 3), 3);
        for (let j = 0; j < rgb.count; j++) rgb.setXYZ(j, tint.r, tint.g, tint.b);
        geo.setAttribute("color", rgb);
        geometries.push(geo);
      }
    }
    const merged = mergeGeometries(geometries);
    geometries.forEach((g) => g.dispose());
    if (!merged) continue;
    const mat = material.clone() as T.MeshStandardMaterial | T.MeshBasicMaterial;
    mat.onBeforeCompile = material.onBeforeCompile;
    mat.customProgramCacheKey = material.customProgramCacheKey;
    mat.vertexColors = true;
    // Keep the same dynamic day/night light colour.
    mat.color = (material as T.MeshStandardMaterial | T.MeshBasicMaterial).color;
    const draw = new T.Mesh(merged, mat);
    draw.name = "Fixed " + mat.name;
    draw.castShadow = true;
    draw.receiveShadow = parts[0].receiveShadow;
    fixed.add(draw);
    parts.forEach((p) => (p.visible = false));
  }
  site.add(fixed);
}
