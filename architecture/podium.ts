import * as T from "three";
import { Batch, ShapeLibrary } from "./geometry";
import {
  corridor,
  halfX,
  halfZ,
  project,
  ft,
  northGallery,
  northScreen,
  parapet,
  slabTop,
  wing,
} from "@/data/project";
import { wingIds, wings } from "@/data/facade";
import { buildCrown } from "./facade";
import type { Surfaces } from "./materials";

export function buildTerrace(g: ShapeLibrary, m: Surfaces) {
  const b = new Batch(g, new T.Group());
  b.root.name = project.levels.top;
  for (const id of wingIds) {
    const { x, z } = wings[id],
      sx = Math.sign(x);
    buildCrown(b, m, id);
    b.add(
      "Parapet",
      g.outline(wing.width - 0.18, wing.depth - 0.18, 0.68, parapet - slabTop, 0.21),
      m.white,
      [x, (parapet + slabTop) / 2, z],
      [1, 1, wings[id].depth / wing.depth],
      0,
      0xf4eee3,
    );
    b.add(
      "Coping",
      g.outline(wing.width - 0.12, wing.depth - 0.12, 0.72, 0.075, 0.27),
      m.chalk,
      [x, parapet, z],
      [1, 1, wings[id].depth / wing.depth],
      0,
      0xfaf8f1,
    );
    b.box(m.grass, [(halfX - 0.67) * sx, 1.25, z], [0.58, 0.36, 15.55]);
    if (z < 0) b.box(m.grass, [x, 0.46, z], [13.45, 0.15, 16.1]);
  }
  const rear = halfZ - 1.8;
  b.box(m.chalk, [0, 0.025, (northGallery - rear) / 2], [corridor, 0.31, northGallery + rear], 0xb4ada5);
  // White cap over the gallery. Recess the plant room behind it.
  b.box(m.white, [1.51, 0.93, 0], [0.61, 2.02, wing.gap], 0xfdfcf9);
  b.box(m.white, [-2.1, 1.24, 0], [5.95, 2.48, wing.gap - 0.48], 0xfffefa);
  b.box(m.white, [-2.1, 2.49, 0], [6.35, 0.21, wing.gap - 0.25]);
  b.box(m.glass, [-2.1, 1.32, wing.gap / 2 - 0.2], [2.8, 2.15, 0.12]);
  // The last screen obscures the edge of the terrace landing.
  for (let j = -13; j <= 13; j++)
    b.box(m.chalk, [j * 0.108, 0.216, northScreen], [0.071, 1.51, 0.092], 0xbfc0c5, 0, false);
  b.box(m.chalk, [0, 0.97, northScreen], [corridor, 0.055, 0.13], 0xcecfd3, 0, false);
  b.box(m.chalk, [-4.02, 1.48, 11.81], [ft(70) + 0.55, 0.34, ft(30) + 0.56], 0xf0ecdf);
  b.box(m.water, [-4.02, 1.67, 11.81], [ft(70), 0.07, ft(30)]);
  b.box(m.wood, [10.95, 1.33, 11.81], [7.86, 0.08, 9.71]);
  for (let j = 0; j < 4; j++) {
    b.box(m.chalk, [7.83 + j * 1.78, 1.59, 12.19], [0.86, 0.31, 2.17], 0xf5f3ed);
    b.box(m.chalk, [7.83 + j * 1.78, 1.88, 11.43], [0.86, 0.14, 0.92], 0xf5f3ed, [0.52, 0, 0]);
  }
  return b.finish();
}
