import * as T from "three";
import { asset } from "@/lib/asset";
import type { FlatId } from "@/data/flats";
import { floorplates } from "@/data/flats";
import manifest from "@/data/modelIndex.json";
import { buildFlat } from "./flatRooms";
export const modelPath = (id: FlatId, files: Partial<Record<FlatId, string>> = manifest) => files[id] || null;
export function procedural(id: FlatId) {
  return buildFlat(id);
}
async function decode(url: string) {
  const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/loaders/DRACOLoader.js"),
  ]);
  const manager = new T.LoadingManager().setURLModifier(asset);
  const codec = new DRACOLoader(manager).setDecoderPath("/draco/").setWorkerLimit(2);
  try {
    return (await new GLTFLoader(manager).setDRACOLoader(codec).loadAsync(url)).scene;
  } finally {
    codec.dispose();
  }
}
export async function loadFlat(
  id: FlatId,
  files: Partial<Record<FlatId, string>> = manifest,
  read: (path: string) => Promise<T.Group> = decode,
) {
  const path = modelPath(id, files);
  if (path)
    try {
      const source = await read(path);
      const bounds = new T.Box3().setFromObject(source),
        ext = bounds.getSize(new T.Vector3()),
        plate = floorplates[id];
      if (
        bounds.isEmpty() ||
        ext.x > plate.width + 0.08 ||
        ext.z > plate.depth + 0.08 ||
        ext.y > 2.1 ||
        ext.y <= 0
      )
        throw Error("Check cut height, origin and metric footprint");
      const group = new T.Group();
      group.name = "GLB " + id;
      group.add(source);
      const centre = bounds.getCenter(new T.Vector3());
      source.position.add(new T.Vector3(plate.x - centre.x, -bounds.min.y, plate.z - centre.z));
      group.traverse((n) => {
        if (n instanceof T.Group) n.renderOrder = 3500;
        if (n instanceof T.Light) n.visible = false;
        if (n instanceof T.Mesh) {
          n.renderOrder = 15;
          n.castShadow = false;
          for (const m of [n.material].flat()) {
            m.userData.originalOpacity = m.opacity;
            m.transparent = true;
            m.forceSinglePass = true;
          }
        }
      });
      return { type: "glb" as const, group };
    } catch (err) {
      console.warn("Falling back to traced " + id, err);
    }
  return { type: "procedural" as const, kit: procedural(id) };
}
