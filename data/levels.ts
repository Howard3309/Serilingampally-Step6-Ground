import { FLOOR_COUNT, floorName, floorBase, storey } from "./project";
import { typicalFloor, type FlatId } from "./floorplates";
export type FlatStatus = "available" | "hold" | "sold";
export type Override = Partial<{ price: number; status: FlatStatus; view: string }>;
type Overrides = Partial<Record<FlatId, Override>>;
export type Basement = "basement" | "basement-2";
export type Level = Basement | "ground" | number | "terrace";
export const isBasement = (id: Level | null): id is Basement => id === "basement" || id === "basement-2";
// Only commercial information can vary. Preserve the original mock amounts
// verbatim instead of repricing the units using the corrected area schedule.
const samples = [
  [203, 207, 224, 203],
  [266, 270, 290, 266],
  [206, 209, 227, 206],
  [207, 210, 228, 207],
  [208, 211, 229, 208],
  [209, 212, 230, 209],
  [210, 213, 231, 210],
  [211, 214, 232, 211],
  [212, 215, 234, 212],
  [213, 217, 235, 213],
  [214, 218, 236, 214], // Floor 11, sample only
];
export const mockPrice = (floor: number, index: number) => samples[floor - 1][index] * 100000;
const overrides: Record<number, Overrides> = {};
export const floors = Array.from({ length: FLOOR_COUNT }, (_, i) => {
  const number = i + 1;
  return {
    ...typicalFloor,
    number,
    name: floorName(number),
    label: "Floor " + number,
    base: floorBase(number),
    height: storey,
    overrides: overrides[number],
  };
});
export const levelList: Level[] = [
  "terrace",
  ...floors.map((f) => f.number).reverse(),
  "ground",
  "basement",
  "basement-2",
];
export const levelLabel = (level: Level) =>
  typeof level === "number"
    ? floors[level - 1].label
    : { ground: "Ground", basement: "Basement 01", "basement-2": "Basement 02", terrace: "Terrace" }[level];
export const parseLevel = (text: string | null) => levelList.find((l) => String(l) === text);
