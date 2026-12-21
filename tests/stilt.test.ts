import { test } from "node:test";
import assert from "node:assert/strict";
import { zones, findZone } from "@/data/common";
import { paper, plot, scale, lines, solids, world, tableCentres, type XY } from "@/data/stilt";
import { furnishedUV, photosFor } from "@/data/gallery";
import { basementXZ, lifts, ramp, stairs } from "@/data/basement";
import { targetFor } from "@/architecture/selection";
import { FLOOR_COUNT } from "@/data/project";
const inside = ([x, y]: XY, pts: XY[]) => {
  let result = false;
  for (let j = 0; j < pts.length; j++) {
    const [x1, y1] = pts[j],
      [x2, y2] = pts[(j + 1) % pts.length];
    if (y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) result = !result;
  }
  return result;
};
test("Ground hit regions stay on site and never intercept an adjacent room", () => {
  const vertices = zones.flatMap((z) => z.polygon);
  assert.equal(zones.length, 31);
  for (const z of zones) {
    assert.ok(z.name && z.polygon.length >= 3 && photosFor(z).length, z.id);
    for (const p of z.polygon) {
      assert.ok(
        inside(p, plot) ||
          plot.some(([a, b]) => a === p[0] && b === p[1]) ||
          p[0] === plot[5][0] ||
          p[0] === plot[0][0] ||
          p[1] === plot[6][1],
        z.id,
      );
      const uv = furnishedUV(p);
      assert.ok(Math.hypot(...uv.map((v, i) => paper[i] + v * paper[i + 2] - p[i])) < 1e-7);
    }
  }
  // Every partition shared by two zones is axis-aligned. Check a point
  // inside every cell cut by the complete set of wall / opening endpoints.
  const mids = (axis: number) => {
    const coords = [...new Set(vertices.map((p) => p[axis]))].sort((a, b) => a - b);
    return coords.slice(1).map((v, i) => (v + coords[i]) / 2);
  };
  for (const x of mids(0))
    for (const y of mids(1)) {
      const hits = zones.filter((z) => inside([x, y], z.polygon));
      assert.ok(hits.length <= 1, hits.map((z) => z.id).join("/"));
    }
});
test("Stilt entrance, rear door, tables, drive widths and gate agree with the trace", () => {
  assert.equal(tableCentres.length, 8);
  assert.ok(tableCentres.every((p) => inside(p, findZone("banquet")!.polygon)));
  const near = (v: number, d: number, t = 0.025) => assert.ok(Math.abs(v - d) < t, String(v));
  near((7.3 - plot[0][0]) * scale, 8);
  near((plot[5][0] - 979) * scale, 8);
  near((plot[6][1] - 1467.7) * scale, 8);
  near(Math.hypot(plot[3][0] - plot[4][0], plot[3][1] - plot[4][1]) * scale, 6.1);
  assert.ok(lines.some((r) => r.at === 108.4 && r.doors.some(([x, y]) => x === 323.4 && y === 383)));
  assert.ok(lines.some((r) => r.at === 546.5 && r.doors.some(([x, y]) => x === 1379 && y === 1409)));
  for (const run of lines) {
    const cuts = [...run.glass, ...run.doors, ...solids(run)].sort((a, b) => a[0] - b[0]);
    let last = run.from;
    for (const [start, end] of cuts) {
      assert.equal(last, start);
      assert.ok(end > start);
      last = end;
    }
    assert.equal(last, run.to);
  }
});
test("Independently registered lift and stair centres and ramp axis match the basement sheet", () => {
  const reference = [...lifts, ...stairs, ramp];
  const targets: XY[] = ["passenger-lift", "service-lift", "stair-1", "stair-2", "entry"].map((id) => {
    const pts = findZone(id)!.polygon;
    const [u, v] = pts[0],
      [r, b] = pts[2];
    // Use the stair flight from the first tread. The Ground circulation
    // zone also includes the separate vestibule north of this line.
    if (id === "stair-2") return [(u + r) / 2, (1238 + b) / 2];
    if (id === "entry") return [u, (v + b) / 2];
    return [(u + r) / 2, (v + b) / 2];
  });
  reference.forEach(([l, t, r, b], i) => {
    const [x, z] = world(targets[i]),
      [bx, bz] = basementXZ([(l + r) / 2, (t + b) / 2]);
    // The ramp runs through different extents on the two sheets.
    assert.ok(Math.abs(x - bx) < 0.1);
    if (i < 4) assert.ok(Math.abs(z - bz) < 0.1);
  });
});
test("Selecting Ground lifts every residential level and the roof while the cutaway stays solid", () => {
  assert.deepEqual(targetFor("ground", "ground"), { lift: 0, opacity: 1 });
  for (let i = 0; i <= FLOOR_COUNT; i++)
    assert.deepEqual(targetFor(i === FLOOR_COUNT ? "terrace" : i + 1, "ground"), {
      lift: 13 + i * 1.8,
      opacity: 0.15,
    });
});
