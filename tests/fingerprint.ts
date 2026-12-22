import * as T from "three";
import { createHash } from "node:crypto";
export function fingerprint(group: T.Object3D) {
  const hash = createHash("sha256");
  group.traverse((n) => {
    hash.update(JSON.stringify([n.name, n.position.toArray(), n.scale.toArray(), n.quaternion.toArray()]));
    if (!(n instanceof T.Mesh)) return;
    for (const a of [
      n.geometry.index,
      ...Object.values(n.geometry.attributes),
      (n as T.InstancedMesh).instanceMatrix,
      (n as T.InstancedMesh).instanceColor,
    ]) {
      if (a) hash.update(new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength));
    }
  });
  return hash.digest("hex");
}
