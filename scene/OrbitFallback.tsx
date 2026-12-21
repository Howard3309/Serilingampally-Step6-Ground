import { useEffect, useRef } from "react";
import { initial, orbitFrames, orbitStep, northFrame } from "./viewpoints";
import { projectedSection } from "./projected";
import { asset } from "@/lib/asset";

import { basementPlan } from "@/data/basement";
import { isBasement } from "@/data/levels";
import { showingPlans, useViewer } from "@/lib/viewer";

// A reduced, fixed-elevation orbit for devices without WebGL 2. These frames
// are projections of the actual procedural model, see scripts/render-views.mjs.
export function OrbitFallback({ onReady }: { onReady: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null!);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d")!;
    const needle = document.getElementById("compass-disc");
    const count = orbitFrames,
      cache = new Map<string, HTMLImageElement>();
    let disposed = false,
      angle = 0,
      zoom = 1,
      shift = 0,
      loaded = false;
    const section = projectedSection(canvas, draw);
    function frame(i: number) {
      const n = ((i % count) + count) % count;
      const url = "/orbit/" + (useViewer.getState().night ? "night" : "day") + "-" + n + ".webp";
      if (!cache.has(url)) {
        const image = new Image();
        image.onload = () => {
          if (!disposed && Math.round(angle + count * 1000) % count === n) draw();
        };
        image.src = asset(url);
        cache.set(url, image);
        if (cache.size > 8) cache.delete(cache.keys().next().value!);
      }
      return cache.get(url)!;
    }
    const plans = new Map<string, HTMLImageElement>();
    function draw() {
      if (loaded && showingPlans(useViewer.getState())) return;
      const i = Math.round(angle);
      const image = frame(i);
      if (!image.complete || !image.naturalWidth) return;
      const w = canvas.width,
        h = canvas.height,
        iw = image.naturalWidth,
        ih = image.naturalHeight;
      const dh = Math.min(h, w * 1.12) * zoom,
        dw = (dh * iw) / ih;
      const top = (h - dh) * 0.5 + shift * dh,
        left = (w - dw) * 0.5;
      ctx.drawImage(image, left, top, dw, dh);
      // Edge extension keeps the same field of view on very tall and ultrawide displays.
      const a = Math.ceil(ih * 0.046),
        f = (a / ih) * dh;
      if (top > 0) ctx.drawImage(image, 0, 0, iw, a, left, 0, dw, top + f + 1);
      if (top + dh < h)
        ctx.drawImage(image, 0, ih - a, iw, a, left, top + dh - f - 1, dw, h - top - dh + f + 1);
      if (left > 0) {
        const src = Math.round(dw * 0.14);
        ctx.drawImage(canvas, left, 0, src, h, 0, 0, left + src + 1, h);
        ctx.drawImage(canvas, w - left - src, 0, src, h, w - left - src, 0, left + src + 1, h);
      }
      const level = useViewer.getState().selectedFloor;
      let heading = initial.a + i * orbitStep;
      const plan = isBasement(level) ? basementPlan : null;
      if (plan) {
        let sheet = plans.get(plan.src);
        if (!sheet) {
          sheet = new Image();
          sheet.onload = () => {
            if (!disposed) draw();
          };
          sheet.src = asset(plan.src);
          plans.set(plan.src, sheet);
        }
        if (sheet.naturalWidth) {
          const ratio = Math.min((w * 0.94) / plan.w, (h * 0.84) / plan.h) * zoom;
          ctx.fillStyle = "#e9e7df";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(
            sheet,
            (w - plan.w * ratio) / 2,
            (h - plan.h * ratio) / 2 + shift * h,
            plan.w * ratio,
            plan.h * ratio,
          );
        }
      } else heading = section.render(i, dw, dh, left, top, zoom, shift);
      if (needle) needle.style.transform = "rotate(" + heading + "rad)";
      if (!loaded) {
        loaded = true;
        onReady();
      }
      frame(i - 1);
      frame(i + 1);
    }
    function resize() {
      const dpr = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      draw();
    }
    function scale(by: number) {
      zoom = Math.max(1, Math.min(3.6, zoom * by));
      constrain();
      draw();
    }
    function constrain() {
      const limit = 0.48 * (1 - 1 / zoom);
      shift = Math.min(limit, Math.max(-limit, shift));
    }
    let saved = { angle, zoom, shift };
    const stop = useViewer.subscribe((state, last) => {
      // Markers mount on the next React commit when leaving the plan board.
      if (
        state.modelView &&
        (!last.modelView || state.selectedFloor !== last.selectedFloor || state.route !== last.route)
      ) {
        requestAnimationFrame(() => {
          if (!disposed) draw();
        });
      }
      if (state.selectedFloor !== last.selectedFloor) {
        if (last.selectedFloor === null) saved = { angle, zoom, shift };
        if (state.selectedFloor === null) ({ angle, zoom, shift } = saved);
        else {
          zoom = 1;
          shift = 0;
        }
      }
      if (state.action === last.action) {
        draw();
        return;
      }
      switch (state.action?.type) {
        case "reset":
          angle = 0;
          zoom = 1;
          shift = 0;
          break;
        case "north":
          angle = northFrame;
          break;
        case "closer":
          scale(1.22);
          return;
        case "farther":
          scale(1 / 1.22);
          return;
        case "left":
          angle--;
          break;
        case "right":
          angle++;
          break;
        case "up":
          shift -= 0.09;
          break;
        case "down":
          shift += 0.09;
          break;
      }
      constrain();
      draw();
    });
    const pointers = new Map<number, PointerEvent>();
    function span() {
      const [a, b] = Array.from(pointers.values());
      return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
    }
    function down(e: PointerEvent) {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, e);
    }
    function up(e: PointerEvent) {
      pointers.delete(e.pointerId);
    }
    function move(e: PointerEvent) {
      const start = pointers.get(e.pointerId);
      if (!start) return;
      if (pointers.size > 1) {
        const dist = span();
        pointers.set(e.pointerId, e);
        scale(span() / dist);
        return;
      }
      angle -= (e.clientX - start.clientX) / Math.max(28, canvas.clientWidth / 19);
      shift += (e.clientY - start.clientY) / canvas.clientHeight / zoom;
      constrain();
      pointers.set(e.pointerId, e);
      draw();
    }
    function wheel(e: WheelEvent) {
      e.preventDefault();
      scale(Math.exp(-e.deltaY * 0.0016));
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("wheel", wheel, { passive: false });
    resize();
    return () => {
      disposed = true;
      observer.disconnect();
      stop();
      section.dispose();
      cache.clear();
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("pointermove", move);
    };
  }, [onReady]);
  return (
    <canvas
      ref={ref}
      data-renderer="cached"
      className="h-full w-full touch-none"
      aria-label="Fixed-elevation orbit, rendered from the 3D model. Enable WebGL 2 for free orbit."
    />
  );
}
