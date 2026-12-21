import type { FlatId } from "../floorplates";
import { areasSft } from "../floorplates";
export type Shot = {
  id: string;
  title: string;
  room: string;
  src: string;
  thumb: string;
  x: number;
  y: number;
  lookAngleDeg: number;
};
export type Plan = { src: string; w: number; h: number };
export type Residence = { id: FlatId; areaSft: number; plan: Plan | null; shots: Shot[] };
export function residence(id: FlatId, assets: Pick<Residence, "plan" | "shots">): Residence {
  return { id, areaSft: areasSft[id], ...assets };
}
