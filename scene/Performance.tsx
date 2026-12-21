import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";

// Opt-in only. Report completed scene frames during active rendering,
// ignoring the intervals spent asleep under frameloop="demand".
export function Performance() {
  const panel = useRef<HTMLElement | null>(null);
  const timings = useRef({ n: 0, start: 0, last: 0 });
  useEffect(() => {
    panel.current = document.getElementById("fps");
  }, []);
  useFrame(({ gl }) => {
    if (!panel.current) return;
    const now = performance.now(),
      v = timings.current;
    if (!v.last || now - v.last > 3500) {
      v.n = 0;
      v.start = now;
    } else v.n++;
    v.last = now;
    const elapsed = now - v.start;
    if (elapsed >= 650) {
      const fps = ((1000 * v.n) / elapsed).toFixed(1);
      panel.current.textContent =
        fps + " fps  ·  " + gl.info.render.calls + " calls  ·  " + gl.getPixelRatio().toFixed(2) + "×";
      v.n = 0;
      v.start = now;
    }
  }, 2);
  return null;
}
