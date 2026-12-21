import * as T from "three";
import { FLOOR_COUNT, floorBase, storey, roof } from "@/data/project";

import { floorplates, isBasement, type FlatId } from "@/data/flats";
import type { Level } from "@/lib/viewer";

export const fadedOpacity = 0.15;
export const rank = (level: Level) =>
  typeof level === "number"
    ? level
    : { ground: 0, basement: -1, "basement-2": -2, terrace: FLOOR_COUNT + 1 }[level];
export const levelBase = (level: Level) =>
  level === "terrace" ? roof : typeof level === "number" ? floorBase(level) : 0;
export const flatCentre = (id: FlatId) => {
  const { x, z } = floorplates[id];
  return new T.Vector3(x, storey / 2 - 0.07, z);
};
export function targetFor(level: Level, selection: Level | null) {
  const distance = selection === null ? 0 : rank(level) - rank(selection);
  const cut = selection !== null && selection !== "terrace";
  const lift = cut && distance > 0 && !isBasement(level) ? 13 + (distance - 1) * 1.8 : 0;
  return { lift, opacity: !cut || distance === 0 ? 1 : isBasement(selection) ? 0 : fadedOpacity };
}

// Exact solution for a critically damped spring. Carry the velocity through a
// change of target, even if a second floor is picked before the first settles.
export class Spring {
  velocity = 0;
  constructor(public value: number) {}
  advance(target: number, seconds: number, frequency = 13) {
    if (this.value === target && this.velocity === 0) return false;
    const error = this.value - target;
    const decay = Math.exp(-frequency * seconds);
    const v = this.velocity + frequency * error;
    this.value = target + (error + v * seconds) * decay;
    this.velocity = (this.velocity - frequency * v * seconds) * decay;
    if (Math.abs(this.value - target) < 0.0004 && Math.abs(this.velocity) < 0.005) {
      this.value = target;
      this.velocity = 0;
      return false;
    }
    return true;
  }
}
type Binding = { base: T.Material; local: T.Material };
const banks = new WeakMap<T.Object3D, Binding[]>();
/** Clone once per distinct source material in each level, never per instance. */
export function isolateLevel(group: T.Object3D, level: Level) {
  if (banks.has(group)) return group;
  if (typeof level !== "number") group.userData = { ...group.userData, kind: level };
  const bank = new Map<T.Material, T.Material>();
  const clone = (base: T.Material) => {
    let local = bank.get(base);
    if (!local) {
      local = base.clone();
      // Material.copy omits these callbacks. The clay and railing need both.
      local.onBeforeCompile = base.onBeforeCompile;
      local.customProgramCacheKey = base.customProgramCacheKey;
      bank.set(base, local);
    }
    return local;
  };
  group.traverse((n) => {
    if (n instanceof T.Mesh)
      n.material = Array.isArray(n.material) ? n.material.map(clone) : clone(n.material);
  });
  banks.set(
    group,
    Array.from(bank, ([base, local]) => ({ base, local })),
  );
  return group;
}

export function ownerOf(node: T.Object3D | null): Level | null {
  for (let n = node; n; n = n.parent) {
    const { kind, number } = n.userData;
    if (kind === "floor" && Number.isInteger(number)) return number;
    if (kind === "ground" || isBasement(kind) || kind === "terrace") return kind;
  }
  return null;
}

const glow = new T.Color(0xffb366);
export class LevelMotion {
  readonly lift = new Spring(0);
  readonly alpha = new Spring(1);
  readonly hover = new Spring(0);
  readonly y: number;
  readonly bindings: Binding[];
  readonly order: number;
  constructor(
    readonly group: T.Object3D,
    readonly level: Level,
  ) {
    isolateLevel(group, level);
    this.y = group.position.y;
    this.order = group.renderOrder;
    this.bindings = banks.get(group)!;
  }
  update(selected: Level | null, hovered: Level | null, dt: number) {
    const target = targetFor(this.level, selected);
    const moving = this.lift.advance(target.lift, dt);
    const fading = this.alpha.advance(target.opacity, dt, 15);
    const highlighting = this.hover.advance(
      this.level === hovered && this.level !== selected ? 1 : 0,
      dt,
      24,
    );
    this.group.position.y = this.y + this.lift.value;
    const alpha = this.alpha.value,
      highlight = this.hover.value;
    const faded = alpha < 1;
    // Draw front surfaces before more distant transparent parts. Keeping depth
    // writes avoids dozens of glass, wall and slab layers accumulating to opaque.
    this.group.renderOrder = faded
      ? 1 + Math.abs(rank(this.level) - (selected === null ? 0 : rank(selected)))
      : this.order;
    for (const { base, local } of this.bindings) {
      const transparent = base.transparent || faded;
      if (transparent !== local.transparent) {
        local.transparent = transparent;
        local.forceSinglePass = faded || base.forceSinglePass;
        local.needsUpdate = true;
      }
      local.opacity = base.opacity * alpha;
      if (base.alphaTest > 0) local.alphaTest = base.alphaTest * alpha;
      // Synchronise only time-of-day properties, never opacity or transforms.
      if (base instanceof T.MeshBasicMaterial && local instanceof T.MeshBasicMaterial)
        local.color.copy(base.color);
      if (
        (base instanceof T.MeshStandardMaterial || base instanceof T.MeshLambertMaterial) &&
        (local instanceof T.MeshStandardMaterial || local instanceof T.MeshLambertMaterial)
      ) {
        local.emissive.copy(base.emissive);
        local.emissiveIntensity = base.emissiveIntensity;
        if (highlight > 0) {
          local.emissive.multiplyScalar(base.emissiveIntensity);
          local.emissive.r += glow.r * highlight * 0.28;
          local.emissive.g += glow.g * highlight * 0.28;
          local.emissive.b += glow.b * highlight * 0.28;
          local.emissiveIntensity = 1;
        }
        if (base instanceof T.MeshStandardMaterial && local instanceof T.MeshStandardMaterial)
          local.envMapIntensity = base.envMapIntensity;
      }
    }
    return moving || fading || highlighting;
  }
}
