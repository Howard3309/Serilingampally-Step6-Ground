import { useEffect, useRef } from "react";

// Taps belong to rooms. Once a pointer travels or a second finger joins it,
// let the actual orbit control capture the drag so motion matches the tower.
export function useGroundGestures(enabled: boolean) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const layer = ref.current;
    if (!layer || !enabled) return;
    const pending = new Map<number, PointerEvent>();
    const target = () => document.querySelector<HTMLCanvasElement>(".viewport canvas");
    function transfer() {
      const canvas = target();
      if (!canvas) return;
      for (const down of pending.values()) {
        canvas.dispatchEvent(new PointerEvent("pointerdown", down));
      }
      pending.clear();
    }
    function begin(e: PointerEvent) {
      if (e.button !== 0) return;
      pending.set(e.pointerId, e);
      if (e.target instanceof SVGPolygonElement) e.target.setPointerCapture(e.pointerId);
      if (pending.size > 1) transfer();
    }
    function move(e: PointerEvent) {
      const start = pending.get(e.pointerId);
      if (start && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5) {
        transfer();
        target()?.dispatchEvent(new PointerEvent("pointermove", e));
      }
    }
    function end(e: PointerEvent) {
      pending.delete(e.pointerId);
    }
    function wheel(e: WheelEvent) {
      e.preventDefault();
      target()?.dispatchEvent(new WheelEvent("wheel", e));
    }
    layer.addEventListener("wheel", wheel, { passive: false });
    layer.addEventListener("pointerdown", begin);
    layer.addEventListener("pointermove", move);
    layer.addEventListener("pointerup", end);
    layer.addEventListener("pointercancel", end);
    return () => {
      layer.removeEventListener("wheel", wheel);
      layer.removeEventListener("pointerdown", begin);
      layer.removeEventListener("pointermove", move);
      layer.removeEventListener("pointerup", end);
      layer.removeEventListener("pointercancel", end);
    };
  }, [enabled]);
  return ref;
}
