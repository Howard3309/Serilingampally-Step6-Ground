import { photoHit } from "./angled";
import { hitShared } from "./dollhouse";
import * as T from "three";
import type { FlatId } from "@/data/flats";
import { currentLevel, useViewer, openFurnishedFlat, type Level } from "@/lib/viewer";
import { ownerOf, rank } from "@/architecture/selection";
import { floorplates, isBasement } from "@/data/flats";
import { halfZ, wing, storey, stilt, slabBottom, corridor } from "@/data/project";

export type Hit = { flat: FlatId } | { level: Level } | { space: string } | null;

// Keep picking independent of OrbitControls. Once a drag, pinch or non-primary
// pointer starts, neither pointerup can select anything, even back at the origin.
export function bindPicking(canvas: HTMLCanvasElement, hit: (x: number, y: number) => Hit) {
  const active = new Set<number>();
  let down: { id: number; x: number; y: number; tolerance: number } | null = null;
  let pos: PointerEvent | null = null,
    raf = 0;
  const clear = () => {
    canvas.style.cursor = "";
    useViewer.getState().hoverFloor(null);
    useViewer.getState().hoverSpace(null);
  };
  const cancelHover = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    pos = null;
    clear();
  };
  // React can dispatch an overlay's pointer-enter before the native canvas
  // pointer-leave. In that case preserve the new hover and drop the queued ray.
  function leave(e: PointerEvent) {
    const related = e.relatedTarget;
    if (related instanceof Element && related.closest(".unit-marker, .level-button")) {
      cancelAnimationFrame(raf);
      raf = 0;
      pos = null;
      canvas.style.cursor = "";
    } else cancelHover();
  }
  function hover() {
    raf = 0;
    if (!pos || active.size) return;
    const result = hit(pos.clientX, pos.clientY);
    canvas.style.cursor = result ? "pointer" : "";
    useViewer.getState().hoverSpace(result && "space" in result ? result.space : null);
    if (result && "space" in result) return;
    if (result && "flat" in result) useViewer.getState().hoverFlat(result.flat);
    else useViewer.getState().hoverFloor(result?.level ?? null);
  }
  function start(e: PointerEvent) {
    cancelHover();
    active.add(e.pointerId);
    down =
      active.size === 1 && e.isPrimary && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey
        ? { id: e.pointerId, x: e.clientX, y: e.clientY, tolerance: e.pointerType === "touch" ? 8 : 4 }
        : null;
    if (canvas.hasPointerCapture?.(e.pointerId) === false) canvas.setPointerCapture(e.pointerId);
  }
  function check(e: PointerEvent) {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > down.tolerance) down = null;
  }
  function move(e: PointerEvent) {
    if (active.size) {
      check(e);
      return;
    }
    if (e.pointerType === "touch" || e.buttons) return;
    pos = e;
    if (!raf) raf = requestAnimationFrame(hover);
  }
  function end(e: PointerEvent) {
    check(e);
    active.delete(e.pointerId);
    if (!down || e.pointerId !== down.id) return;
    down = null;
    const state = useViewer.getState(),
      result = hit(e.clientX, e.clientY);
    if (result && "space" in result) {
      state.dispatch({ type: "gallery" });
      return;
    }
    if (!result && state.selectedFlat) {
      state.selectFlat(null);
      return;
    }
    if (!result) state.clearSelection();
    else if ("flat" in result) {
      if (state.selectedFlat) state.selectFlat(result.flat);
      else openFurnishedFlat(result.flat);
    } else state.selectFloor(result.level);
  }
  function cancel(e: PointerEvent) {
    active.delete(e.pointerId);
    down = null;
    cancelHover();
  }
  function reset() {
    active.clear();
    down = null;
    cancelHover();
  }
  const options = { capture: true };
  canvas.addEventListener("pointerdown", start, options);
  canvas.addEventListener("pointermove", move, options);
  canvas.addEventListener("pointerup", end, options);
  canvas.addEventListener("pointercancel", cancel, options);
  canvas.addEventListener("lostpointercapture", cancel, options);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("wheel", cancelHover);
  window.addEventListener("blur", reset);
  return () => {
    reset();
    canvas.removeEventListener("pointerdown", start, options);
    canvas.removeEventListener("pointermove", move, options);
    canvas.removeEventListener("pointerup", end, options);
    canvas.removeEventListener("pointercancel", cancel, options);
    canvas.removeEventListener("lostpointercapture", cancel, options);
    canvas.removeEventListener("pointerleave", leave);
    canvas.removeEventListener("wheel", cancelHover);
    window.removeEventListener("blur", reset);
  };
}

// Five invisible pick primitives per level bridge the gaps between individual
// railing bars. They belong to the floor group and follow the animated transforms.
export function attachPicking(
  canvas: HTMLCanvasElement,
  camera: T.Camera,
  levels: T.Object3D[],
  getFlats: () => T.Group | undefined,
  imported = false,
) {
  const cube = new T.BoxGeometry();
  const proxyMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const probe = new T.Mesh(cube, proxyMaterial);
  const proxies: T.Object3D[] = [],
    targets: T.Object3D[] = [];
  // A proxy has no renderer material and contributes no draw calls. Reuse one
  // scratch mesh for ray tests so every mesh in the model is real architecture.
  const hits: T.Intersection[] = [];
  function intersect(this: T.Object3D, ray: T.Raycaster, out: T.Intersection[]) {
    probe.matrixWorld.copy(this.matrixWorld);
    hits.length = 0;
    probe.raycast(ray, hits);
    for (const hit of hits) {
      hit.object = this;
      out.push(hit);
    }
  }
  for (const group of levels) {
    if (imported) {
      group.traverse((o) => {
        if (o instanceof T.Mesh) targets.push(o);
      });
      continue;
    }
    const level = ownerOf(group);
    if (isBasement(level)) continue;
    const h = level === "ground" ? stilt : typeof level === "number" ? storey : 2;
    const y = h / 2 + slabBottom;
    function add(x: number, z: number, w: number, d: number) {
      const mesh = new T.Object3D();
      mesh.raycast = intersect;
      mesh.visible = false;
      mesh.name = "Pick area";
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      group.add(mesh);
      proxies.push(mesh);
      targets.push(mesh);
    }
    for (const { x, z, depth } of Object.values(floorplates)) {
      add(x, z, wing.width, depth);
    }
    add(0, 0, corridor, 2 * halfZ - 1.2);
  }
  const ray = new T.Raycaster(),
    point = new T.Vector2();
  const stop = bindPicking(canvas, (x, y) => {
    const rect = canvas.getBoundingClientRect();
    point.set((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height);
    camera.updateMatrixWorld();
    ray.setFromCamera(point, camera);
    const flats = getFlats();
    if (flats?.visible && typeof currentLevel(useViewer.getState()) === "number") {
      const photo = photoHit(x - rect.left, y - rect.top);
      if (photo) return { flat: photo };
      const volume = ray.intersectObjects(flats.children, false)[0];
      if (volume) return { flat: volume.object.userData.id };
    }
    const state = useViewer.getState();
    if (isBasement(state.selectedFloor)) {
      const p = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -0.75), new T.Vector3());
      const space = p && hitShared(p.x, p.z, state.selectedFloor);
      return space ? { space } : null;
    }
    if (state.selectedFlat) return null;
    const first = ray.intersectObjects(targets, false).find((hit) => {
      for (let n = hit.object.parent; n; n = n.parent) if (!n.visible) return false;
      return true;
    });
    const level = first ? ownerOf(first.object) : null;
    return level === null ? null : { level };
  });
  return () => {
    stop();
    for (const p of proxies) p.removeFromParent();
    cube.dispose();
    proxyMaterial.dispose();
  };
}
