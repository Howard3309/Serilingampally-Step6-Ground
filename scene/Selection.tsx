import { createDollhouse, isCut } from "./dollhouse";
import { section } from "./cutaway";
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as T from "three";
import { LevelMotion, ownerOf, Spring, rank, levelBase } from "@/architecture/selection";
import { isBasement } from "@/data/levels";
import { reduced } from "@/lib/motion";
import { currentLevel, useViewer } from "@/lib/viewer";
import { attachPicking } from "./picking";
import { createVolumes } from "./volumes";

export function Selection({ root, imported = false }: { root: T.Object3D; imported?: boolean }) {
  const { gl, camera, invalidate } = useThree();
  const system = useMemo(() => {
    const motions: LevelMotion[] = [];
    root.traverse((group) => {
      if (!["floor", "basement", "basement-2", "ground", "terrace"].includes(group.userData.kind)) return;
      const id = ownerOf(group);
      if (id !== null) motions.push(new LevelMotion(group, id));
    });
    const overlays = new T.Group();
    overlays.name = "Flat overlays";
    // Retain outgoing overlays until they fade to zero. Reversing a selection
    // reuses both the current position and the spring velocity for each storey.
    const layers = motions.flatMap((motion) => {
      if (typeof motion.level !== "number") return [];
      const volumes = createVolumes();
      volumes.group.name = "Flats " + motion.group.name;
      overlays.add(volumes.group);
      return [{ motion, number: motion.level, volumes, fade: new Spring(0) }];
    });
    const model = createDollhouse(invalidate, root);
    overlays.add(model.group);
    return { model, section: section(root), motions, layers, overlays, first: true, animating: false };
  }, [root]);
  useLayoutEffect(() => {
    const detach = attachPicking(
      gl.domElement,
      camera,
      system.motions.map((m) => m.group),
      () => system.layers.find((layer) => layer.number === currentLevel(useViewer.getState()))?.volumes.group,
      imported,
    );
    const unsubscribe = useViewer.subscribe((next, prev) => {
      if (next.selectedFloor !== prev.selectedFloor || next.hoveredFloor !== prev.hoveredFloor)
        system.first = !system.animating;
      if (
        next.artRevision !== prev.artRevision ||
        next.selectedFloor !== prev.selectedFloor ||
        next.hoveredFloor !== prev.hoveredFloor ||
        next.hoveredFlat !== prev.hoveredFlat ||
        next.hoveredSpace !== prev.hoveredSpace ||
        next.selectedFlat !== prev.selectedFlat ||
        next.modelView !== prev.modelView ||
        next.route !== prev.route
      )
        invalidate();
    });
    invalidate();
    return () => {
      unsubscribe();
      detach();
      system.model.dispose();
      system.layers.forEach((layer) => layer.volumes.dispose());
    };
  }, [system, camera, gl, imported, invalidate]);
  useFrame(({ size }, elapsed) => {
    const state = useViewer.getState();
    const selected = currentLevel(state);
    // The first frame can include minutes of idle time in demand mode.
    const dt =
      reduced() || state.route.step === "shot" || state.route.step === "plan"
        ? 3
        : system.first
          ? 1 / 60
          : Math.min(elapsed, 0.24);
    system.first = false;
    let more = system.section(selected, dt, camera, size.width, size.height),
      moved = false;
    for (const m of system.motions) {
      const old = m.group.position.y;
      const changing = m.update(selected, state.hoveredFloor, dt);
      const active = m.level === selected && isCut(selected);
      // Keep original floor packets intact. The section replaces their closed envelope.
      m.group.visible = !active && !isBasement(m.level);
      more = more || changing;
      moved = moved || old !== m.group.position.y;
    }
    for (const { motion, number, volumes, fade } of system.layers) {
      const current = number === selected;
      if (!current && fade.value === 0) continue;
      const fading = fade.advance(current ? 1 : 0, dt, 17);
      const base = levelBase(number) + motion.lift.value;
      volumes.group.position.y = base;
      volumes.show(number, fade.value);

      more = more || fading;
    }
    camera.updateMatrixWorld();
    const base = system.motions.find((m) => m.level === selected)?.group.position.y;
    more = system.model.update(camera, size.width, size.height, dt, base) || more;
    const unsettled = more;
    if (moved || (system.animating && !unsettled)) gl.shadowMap.needsUpdate = true;
    system.animating = unsettled;
    if (unsettled) invalidate();
  });
  return <primitive object={system.overlays} dispose={null} />;
}
