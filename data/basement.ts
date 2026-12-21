import media from "./flats/basement.generated.json";
import type { Plan } from "./flats/media";
import type { Point } from "./common";
export const basementPlan: Plan | null = media.plan;
// One shared 01 & 02 sheet. The count belongs to that sheet and is never multiplied.
export const printedParking = 38;
export const outline: Point[] = [
  [70, 294],
  [408, 294],
  [408, 282],
  [937, 207],
  [937, 1426],
  [70, 1426],
];
// Coordinates on the unaltered screenshot. The 18' [5.49] string spans 122 px.
export const pixel = 5.49 / 122;
export const basementXZ = ([x, y]: Point): Point => [(503 - x) * pixel, (861 - y) * pixel];
export type Box = [number, number, number, number];
export const ramp: Box = [680, 368, 805, 809];
export const stairs: Box[] = [
  [577, 804, 668, 877],
  [467, 1166, 539, 1258],
];
export const lifts: Box[] = [
  [539, 730, 589, 781],
  [539, 943, 613, 993],
];
export const bays: Box[] = [];
for (const y of [324, 419, 506, 627, 739, 802, 869, 931, 1014, 1103, 1213]) {
  for (const x of [75, 186]) bays.push([x, y, x + 109, y + 55]);
}
for (const y of [416, 498, 584, 656]) bays.push([429, y, 538, y + 54]);
for (const y of [498, 584]) bays.push([551, y, 660, y + 54]);
bays.push([472, 1015, 581, 1069]);
for (const y of [1015, 1092, 1201]) bays.push([594, y, 703, y + 54]);
for (const y of [1015, 1102, 1170, 1253, 1351]) bays.push([815, y, 924, y + 54]);
// The source has 37 clear triangular bay symbols despite the printed total.
// Leave the unmarked box by the stair unassigned. Red column traces follow.
export const columns: Box[] = [];
for (const [y, ...xs] of [
  [396, 173, 446],
  [486, 173, 288, 442],
  [574, 173, 449],
  [368, 623, 804],
  [464, 609, 804],
  [557, 537, 609, 804],
  [662, 804],
  [726, 173, 439, 804],
  [991, 173, 439, 537, 676, 814],
  [1081, 173, 288, 442, 537, 632, 814],
  [1169, 173, 449],
  [1162, 537],
  [1235, 814],
  [1317, 173, 439, 814],
])
  for (const x of xs) columns.push([x, y, x + (x === 814 || x === 449 ? 21 : 30), y + 8]);
for (const [x, y] of [
  [305, 396],
  [537, 396],
  [275, 574],
  [275, 703],
  [633, 703],
  [305, 991],
  [275, 1169],
  [633, 1162],
  [275, 1293],
  [537, 1293],
  [633, 1293],
])
  columns.push([x, y, x + 8, y + 31]);
