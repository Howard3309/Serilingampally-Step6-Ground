import { levelLabel, type Basement } from "@/data/levels";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import type { Shot } from "@/data/flats/media";
import { asset } from "@/lib/asset";
import { time, transition } from "@/lib/motion";
import { useViewer } from "@/lib/viewer";
import { ResponsiveImage } from "./ResponsiveImage";
import { LevelSelect } from "./LevelSelect";

const initial = { scale: 1, x: 0, y: 0 };
type XY = { x: number; y: number };
const diff = (a: XY, b: XY) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x: number, bound: number) => Math.min(bound, Math.max(-bound, x));

export function PhotoViewer({
  shots,
  index,
  source,
  level,
}: {
  shots: Shot[];
  index: number;
  source: string;
  level: number | "ground" | Basement;
}) {
  const reduced = useReducedMotion();
  const current = shots[index];
  const [zoom, setZoom] = useState(initial);
  const gesture = useRef({
    points: new Map<number, XY>(),
    origin: { x: 0, y: 0 },
    last: initial,
    span: 0,
    pinched: false,
  });
  const area = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const dispatch = useViewer.getState().dispatch;
  const show = (i: number) => dispatch({ type: "shot", index: (i + shots.length) % shots.length });
  function adjust(scale: number, x = zoom.x, y = zoom.y) {
    const w = area.current!.clientWidth,
      h = area.current!.clientHeight;
    scale = Math.max(1, Math.min(5, scale));
    setZoom({ scale, x: clamp(x, (w * (scale - 1)) / 2), y: clamp(y, (h * (scale - 1)) / 2) });
  }
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    setZoom(initial);
    strip.current
      ?.querySelector<HTMLElement>("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reduced ? "instant" : "smooth" });
  }, [index, reduced]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (["+", "=", "-", "0"].includes(e.key)) {
        e.preventDefault();
        adjust(e.key === "0" ? 1 : zoom.scale * (e.key === "-" ? 0.8 : 1.25));
      }
    };
    window.addEventListener("keydown", key);
    const el = area.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      adjust(zoom.scale * Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.002)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", key);
      el.removeEventListener("wheel", wheel);
    };
  });
  function down(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current,
      p = { x: e.clientX, y: e.clientY };
    g.points.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);
    g.last = zoom;
    if (g.points.size === 1) {
      g.origin = p;
      g.pinched = false;
    } else {
      g.pinched = true;
      g.span = diff(...(Array.from(g.points.values()).slice(0, 2) as [XY, XY])) || 1;
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g.points.has(e.pointerId)) return;
    g.points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [a, b] = g.points.values();
    if (b) adjust((g.last.scale * diff(a, b)) / g.span);
    else if (!g.pinched && zoom.scale > 1)
      adjust(zoom.scale, g.last.x + a.x - g.origin.x, g.last.y + a.y - g.origin.y);
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g.points.delete(e.pointerId)) return;
    const dx = e.clientX - g.origin.x,
      dy = e.clientY - g.origin.y;
    if (!g.pinched && zoom.scale === 1 && Math.abs(dx) > Math.max(42, Math.abs(dy) * 1.4))
      show(index - Math.sign(dx));
  }
  return (
    <motion.section
      role="dialog"
      aria-modal="true"
      aria-label="Interior photos"
      className="photo-viewer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={transition(time.quick)}
    >
      <div className="photo-bar">
        <button className="return-btn" ref={close} onClick={() => dispatch({ type: "back" })}>
          <ArrowLeft size={18} />
          {source === "gallery" ? "Back to level" : level === "ground" ? "Back to zone" : "Back to plan"}
        </button>
        {typeof level !== "number" ? (
          <span className="zone-caption">{levelLabel(level)}</span>
        ) : (
          <LevelSelect level={level} />
        )}
        <div className="zoom-controls">
          <button aria-label="Zoom out of photo" onClick={() => adjust(zoom.scale / 1.4)}>
            <Minus size={18} />
          </button>
          <button aria-label="Reset photo zoom" onClick={() => setZoom(initial)}>
            {Math.round(zoom.scale * 100)}%
          </button>
          <button aria-label="Zoom into photo" onClick={() => adjust(zoom.scale * 1.4)}>
            <Plus size={18} />
          </button>
        </div>
      </div>
      <div className="photo-frame">
        <div
          className="photo-area"
          ref={area}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={(e) => gesture.current.points.delete(e.pointerId)}
          onDoubleClick={() => adjust(zoom.scale > 1 ? 1 : 2)}
          data-zoomed={zoom.scale > 1}
        >
          <AnimatePresence initial={false}>
            <motion.div
              className="photo-surface"
              key={current.id}
              layoutId={reduced ? undefined : source + current.id}
              transition={transition(time.photo)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div
                style={{
                  transform: "translate(" + zoom.x + "px," + zoom.y + "px) scale(" + zoom.scale + ")",
                }}
              >
                <ResponsiveImage src={current.src} alt={current.title} zoom={zoom.scale} />
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        <button className="photo-prev" aria-label="Previous photo" onClick={() => show(index - 1)}>
          <ChevronLeft />
        </button>
        <button className="photo-next" aria-label="Next photo" onClick={() => show(index + 1)}>
          <ChevronRight />
        </button>
      </div>
      <div className="photo-meta">
        <strong>{current.title}</strong>
        <span>
          {String(index + 1).padStart(2, "0")} / {String(shots.length).padStart(2, "0")}
        </span>
      </div>
      <div className="photo-strip" ref={strip}>
        {shots.map((shot, i) => (
          <button
            key={shot.id}
            onClick={() => show(i)}
            aria-current={index === i}
            aria-label={"Photo " + (i + 1) + ", " + shot.title}
          >
            <img src={asset(shot.thumb)} alt={shot.title} loading="lazy" />
          </button>
        ))}
      </div>
    </motion.section>
  );
}
