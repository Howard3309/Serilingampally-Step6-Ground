import { buildGround, buildBasement } from "./common";
import * as T from "three";
import { isolateLevel } from "./selection";
import { Batch, ShapeLibrary, randomSeed } from "./geometry";
import { corridor, halfZ, northGallery, northScreen, storey, wing, roof, project } from "@/data/project";
import { wingIds } from "@/data/facade";
import { floors } from "@/data/levels";
import type { Surfaces } from "./materials";
import { buildTerrace } from "./podium";
import { buildWing, gallery } from "./facade";

const span = wing.gap;
const white = 0xfffefa;

function core(b: Batch, m: Surfaces, level: number) {
  const rear = halfZ - 1.8;
  b.box(m.chalk, [0, 0.025, (northGallery - rear) / 2], [corridor, 0.31, northGallery + rear], 0xb4ada5);
  b.box(m.chalk, [-1.41, 0, 0], [6.05, 0.36, span], white);
  for (const z of [4.5, -4.5]) {
    b.box(m.chalk, [-2.62, storey / 2, z], [2.19, storey, 2.4], 0xeeeae5);
    b.box(m.metal, [-1.5, 1.23, z], [0.09, 2.38, 1.34], 0xd1d1d1);
  }
  b.box(m.chalk, [-1.39, storey / 2, -2.36], [3.27, storey, 1.96], white);
  b.box(m.chalk, [-2.7, storey / 2, 0.48], [4.16, storey, 3.37], white);
  // One pair of flights per residential group, landing on the next slab.
  const steps = 10;
  const rise = storey / (2 * steps);
  for (let j = 0; j < steps; j++) {
    for (const back of [-1, 1]) {
      b.add(
        "Stair treads",
        b.shapes.box,
        m.chalk,
        [0.7 * back, (j + (back > 0 ? steps : 0) + 0.5) * rise, -17.18 - 0.3 * j * back],
        [1.39, rise, 0.313],
        0,
        0xdddcd8,
        false,
      );
    }
  }
  // At the north end the screen hangs in front of the landing edge.
  // A 0.66 m stand-off gives the observed 67.6 px pitch in NORTH.
  for (const s of [-1, 1]) {
    const front = s > 0 ? northScreen : -rear;
    const rail = s > 0 ? 0.94 : 1.524;
    b.box(
      m.chalk,
      [0, storey / 2 - (s > 0 ? 0.58 : 0), front - 0.25 * s],
      [corridor, storey, 0.23],
      0x766e68,
    );
    for (let j = -13; j <= 13; j++)
      b.box(m.chalk, [j * 0.108, rail - 0.74, front], [0.071, 1.48, 0.096], 0xd8d9db, 0, false);
    b.box(m.chalk, [0, rail, front], [corridor, 0.055, 0.13], 0xcecfd3, 0, false);
  }
  b.box(
    m.chalk,
    [0, 0, (northGallery + northScreen) / 2],
    [corridor, 0.22, northScreen - northGallery],
    0xa9a4a0,
  );
  // Plain east return and small recessed openings visible in NORTH EAST.
  b.box(m.chalk, [-4.85, storey / 2, 0], [0.24, storey, span], 0xf5f5f3);
  for (const z of [-3.98, 3.98]) b.box(m.glass, [-4.98, 1.73, z], [0.055, 1.39, 1.68], 0xcdcfd0, 0, false);
  gallery(b, m, level);
}

function buildLevel(shapes: ShapeLibrary, materials: Surfaces, level: (typeof floors)[number]) {
  const group = new T.Group();
  group.name = level.name;
  group.userData = { ...level, kind: "floor", core: project.core };
  group.position.y = level.base;
  const b = new Batch(shapes, group);
  const rand = randomSeed(73 * level.number);
  for (const id of wingIds) buildWing(b, materials, id, level.number, rand);
  core(b, materials, level.number);
  return isolateLevel(b.finish(), level.number);
}

export function buildArchitecture(shapes: ShapeLibrary, materials: Surfaces) {
  const root = new T.Group();
  root.name = "Residences";
  for (const id of ["basement-2", "basement"] as const) {
    const plan = buildBasement(shapes, materials, id);
    plan.visible = false;
    root.add(plan);
  }
  root.add(buildGround(shapes, materials));
  for (const level of floors) root.add(buildLevel(shapes, materials, level));
  const terrace = buildTerrace(shapes, materials);
  terrace.position.y = roof;
  root.add(isolateLevel(terrace, "terrace"));
  return root;
}
