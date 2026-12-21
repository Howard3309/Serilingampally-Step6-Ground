import { commonShots } from "@/data/common";
import { writeFile } from "node:fs/promises";
import { residences, flatIds, type FlatId } from "@/data/flats";
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  if (
    new URL(request.headers.get("origin") ?? "about:blank").host !== request.headers.get("host") ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const { id, points } = (await request.json()) as {
    id: FlatId | "common";
    points: Record<string, { x: number; y: number; lookAngleDeg: number }>;
  };
  const bad = () => new Response(null, { status: 400 });
  const shots = id === "common" ? commonShots : flatIds.includes(id) ? residences[id].shots : null;
  if (!shots || !points || Object.keys(points).length !== shots.length) return bad();
  const clean: typeof points = {};
  for (const s of shots) {
    const { x, y, lookAngleDeg } = points[s.id] ?? {};
    if (![x, y, lookAngleDeg].every(Number.isFinite) || x < 0 || x > 1 || y < 0 || y > 1) return bad();
    clean[s.id] = { x, y, lookAngleDeg };
  }
  await writeFile("data/flats/" + id.toLowerCase() + ".hotspots.json", JSON.stringify(clean, null, 2) + "\n");
  return Response.json({ saved: true });
}
