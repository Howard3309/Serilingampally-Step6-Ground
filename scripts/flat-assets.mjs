import { existsSync, readFileSync, writeFileSync } from "node:fs";
const index = {};
for (const id of ["A1", "A2", "A3", "A4"]) {
  const url = "/models/flats/" + id + ".glb",
    file = "public" + url;
  if (!existsSync(file)) continue;
  const data = readFileSync(file);
  if (
    data.length >= 2_000_000 ||
    data.toString("ascii", 0, 4) !== "glTF" ||
    data.readUInt32LE(4) !== 2 ||
    data.length !== data.readUInt32LE(8)
  )
    throw Error(file + " must be a valid GLB 2.0 file under 2 MB");
  const json = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
  if (
    !json.extensionsUsed?.includes("KHR_draco_mesh_compression") ||
    [...json.buffers, ...(json.images || [])].some((x) => x.uri && !x.uri.startsWith("data:"))
  )
    throw Error(file + " needs Draco compression and embedded assets");
  index[id] = url;
}
writeFileSync("data/modelIndex.json", JSON.stringify(index, null, 2) + "\n");
