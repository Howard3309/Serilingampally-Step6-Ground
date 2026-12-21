import { wings } from "./facade";
import { wing } from "./project";
export const flatIds = ["A1", "A2", "A3", "A4"] as const;
export type FlatId = (typeof flatIds)[number];
// In plan order, west is left and north is up. Model axes are +X west and +Z north.
export const quadrants = {
  A1: { wing: "SW", x: 1, z: -1, facing: "South" },
  A2: { wing: "NW", x: 1, z: 1, facing: "North" },
  A3: { wing: "NE", x: -1, z: 1, facing: "North" },
  A4: { wing: "SE", x: -1, z: -1, facing: "South" },
} as const;

export const floorplates = Object.fromEntries(
  flatIds.map((id) => {
    const q = quadrants[id];
    return [id, { ...wings[q.wing], width: wing.width, quadrant: q.wing, facing: q.facing }];
  }),
) as Record<FlatId, { x: number; z: number; width: number; depth: number; quadrant: string; facing: string }>;

// Full and ALLFLOORS both print these values. One plate serves every floor.
export const areasSft = { A1: 2788, A2: 2826, A3: 3037, A4: 2790 } as const;
export const typicalFloor = { type: "typical" as const, areasSft, floorplates };
