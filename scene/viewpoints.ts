import { roof, storey, stilt } from "@/data/project";
import { levelBase } from "@/architecture/selection";
import type { Level } from "@/lib/viewer";

export type Pose = { a: number; p: number; r: number; y: number; x?: number; z?: number };
export const initial: Pose = {
  a: -Math.PI / 6,
  p: Math.PI / 2 + 0.094,
  r: (132 * roof) / 38.41,
  y: roof * 0.526,
};
export const orbitFrames = 24;
export const orbitStep = (2 * Math.PI) / orbitFrames;
export const northFrame = Math.round(-initial.a / orbitStep);

export function focusPose(level: Level, aspect: number, angle: number): Pose {
  const narrow = Math.max(0, Math.min(1, (1.49 - aspect) / 0.6));

  if (level === "terrace") return { a: angle, p: 0.51, r: 111 + 27 * narrow, y: roof };
  return { a: angle, p: 0.88, r: 105 + 33 * narrow, y: levelBase(level) - storey * 0.27 };
}

// The stilt photograph was shot from the north-west. All other selections
// look north from the south edge as in the individual apartment renders.
export const openingAngle = (level: Level | null) => (level === "ground" ? Math.PI / 4 : -Math.PI);
export function selectionPose(level: Level, aspect: number, angle: number): Pose {
  if (level === "terrace") return focusPose(level, aspect, angle);
  const wide = aspect >= 0.84;
  return {
    a: openingAngle(level),
    p: Math.PI / 4,
    r:
      typeof level === "number"
        ? wide
          ? 92
          : 91
        : level === "ground"
          ? wide
            ? 129
            : 143
          : wide
            ? 103
            : 107,
    y: levelBase(level) + 0.65,
  };
}

// Survey cameras use a level optical axis and an off-centre sensor to
// preserve the parallel verticals. Principal points are pixels from top left.
// These views are used only by scripts/compare-renders.mjs.
export const referenceViews = {
  NORTH: {
    width: 1628,
    height: 1134,
    position: [-0.76614, 2.06533, 55.15248],
    target: [-1.12046, 2.06533, 15.15405],
    fov: 71.1575,
    principal: [843.7745, 1013.6957],
  },
  WEST_SIDE: {
    width: 1946,
    height: 1092,
    position: [50.25142, 1.02654, 0.29503],
    target: [10.25195, 1.02654, 0.50032],
    fov: 67.61378,
    principal: [970.3407, 1009.5173],
  },
  NORTH_EAST: {
    width: 1694,
    height: 1188,
    position: [-34.79149, 1.56689, 51.8853],
    target: [-5.96335, 1.56689, 24.15557],
    fov: 68.41904,
    principal: [1075.4174, 1065.6303],
  },
  NORTH_WEST: {
    width: 1948,
    height: 1086,
    position: [42.4323, 1.11423, 43.24123],
    target: [11.75361, 1.11423, 17.57378],
    fov: 69.8171,
    principal: [985.9535, 961.548],
  },
  GATEWAY_VIEW_1: {
    width: 1956,
    height: 1098,
    position: [12.30648, 0.78315, 36.0676],
    target: [-17.90948, 0.78315, 9.85701],
    fov: 61.48053,
    principal: [891.1597, 580.6361],
  },
  GATEWAY_VIEW_2: {
    width: 1956,
    height: 1098,
    position: [-23.90385, 1.18488, 40.99142],
    target: [-3.1798, 1.18488, 6.77865],
    fov: 65.24493,
    principal: [992.9136, 663.1707],
  },
} as const;
