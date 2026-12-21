import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { chooseQuality, tiers, motionDpr } from "@/scene/quality";
import { surfaces, mapNames } from "@/architecture/materials";
import { buildArchitecture } from "@/architecture/tower";
import { ShapeLibrary } from "@/architecture/geometry";
import { floorName } from "@/data/project";
import { LevelMotion } from "@/architecture/selection";

test("Quality overrides are explicit, mobile defaults to medium without AO", () => {
  const mobile = { mobile: true, cores: 8, memory: 8 };
  const desktop = { ...mobile, mobile: false };
  for (const tier of ["low", "medium", "high"]) {
    assert.equal(chooseQuality(tier, mobile), tier);
    assert.equal(chooseQuality(tier, desktop), tier);
  }
  assert.equal(chooseQuality(null, mobile), "medium");
  assert.equal(chooseQuality("invalid", mobile), "medium");
  assert.equal(chooseQuality(null, desktop), "high");
  assert.equal(chooseQuality(null, { ...desktop, memory: 2 }), "low");
  assert.equal(chooseQuality(null, { ...desktop, cores: 4 }), "medium");
  assert.equal(tiers.medium.ao, false);
  assert.equal(tiers.low.bloom, false);
  assert.equal(tiers.high.ao, true);
  assert.ok(tiers.high.samples >= 2);
});

test("Normal data is linear, colour is sRGB, panes stay opaque and share the glazing texture", () => {
  const m = surfaces(mapNames.map(() => new T.Texture()));
  for (const surface of [m.clay, m.white, m.chalk, m.asphalt, m.pavers]) {
    assert.equal(surface.normalMap?.colorSpace, T.NoColorSpace);
    assert.equal(surface.map?.colorSpace, T.SRGBColorSpace);
    assert.ok(surface.normalScale.x > 0);
  }
  assert.equal(m.lit.map, m.glass.map);
  assert.equal(m.lit.emissiveMap, m.glass.map);
  assert.ok(m.glass.roughness < m.clay.roughness);
  assert.ok(m.asphalt.roughness < m.pavers.roughness);
  for (const surface of [m.lit, m.glass]) {
    assert.equal(surface.transparent, false);
    assert.equal(surface.depthWrite, true);
  }
});

test("Fading retains each floor's shader hooks and follows the night reflection strength", () => {
  const m = surfaces(mapNames.map(() => new T.Texture()));
  const tower = buildArchitecture(new ShapeLibrary(), m);
  const one = new LevelMotion(tower.getObjectByName(floorName(1))!, 1);
  const two = new LevelMotion(tower.getObjectByName(floorName(2))!, 2);
  const find = (level: LevelMotion, source: T.MeshStandardMaterial) =>
    level.bindings.find((b) => b.base === source)!.local as T.MeshStandardMaterial;
  const day = m.glass.envMapIntensity;
  m.setLight(1);
  assert.ok(m.glass.envMapIntensity < day);
  for (let i = 0; i < 130; i++) {
    one.update(2, null, 1 / 60);
    two.update(2, null, 1 / 60);
    m.advanceWind(1 / 60);
  }
  for (const source of [m.glass, m.lit, m.clay, m.chalk, m.white]) {
    const a = find(one, source),
      b = find(two, source);
    assert.notEqual(a, b);
    assert.equal(a.onBeforeCompile, source.onBeforeCompile);
    assert.equal(a.customProgramCacheKey(), b.customProgramCacheKey());
    assert.equal(a.envMapIntensity, source.envMapIntensity);
    assert.equal(a.opacity, 0.15);
    assert.equal(b.opacity, 1);
    assert.equal(a.normalMap, b.normalMap);
  }
});

test("Active resolution responds to slow frames and stays bounded on recovery", () => {
  assert.equal(motionDpr(1.65, 1.65, 0.08), 0.72);
  assert.equal(motionDpr(1, 1.65, 0.018), 1);
  assert.equal(motionDpr(0.72, 1, 0.025), 0.72);
  assert.equal(motionDpr(0.99, 1, 0.016), 1);
});
