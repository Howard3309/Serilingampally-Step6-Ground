import { useRef, useEffect, useState, type CSSProperties, type PointerEvent } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { ArrowLeft, ChevronRight, ChevronUp, Images, MoveRight, ImageOff } from "lucide-react";
import { flatIds, atLevel, residences } from "@/data/flats";
import type { Shot } from "@/data/flats/media";
import { type Route, type Detail } from "@/lib/navigation";
import { useViewer } from "@/lib/viewer";
import { preload } from "@/lib/images";
import { asset } from "@/lib/asset";
import { time, transition, reduced } from "@/lib/motion";
import { ResponsiveImage } from "./ResponsiveImage";
import { PhotoViewer } from "./PhotoViewer";
import { LevelSelect, FloorLabel } from "./LevelSelect";

type Point = Pick<Shot, "x" | "y" | "lookAngleDeg">;
const cap = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 10000) / 10000;
export function Showcase({ route }: { route: Route & Detail }) {
  const { id, level } = route;
  const { shots, plan, areaSft } = atLevel(level, id);
  const dispatch = useViewer.getState().dispatch;
  const [highlight, setHighlight] = useState(0);
  const [source, setSource] = useState("pin");
  const [expanded, expand] = useState(false);
  const [edited, setEdited] = useState<Record<string, Point>>({});
  const [message, setMessage] = useState("");
  const edit =
    process.env.NODE_ENV === "development" && new URLSearchParams(location.search).get("hotspots") === "edit";
  const points = Object.fromEntries(
    shots.map(({ id, x, y, lookAngleDeg }) => [id, edited[id] ?? { x, y, lookAngleDeg }]),
  );
  const active = route.step === "shot" ? route.index : Math.min(highlight, shots.length - 1);
  const viewing = route.step === "shot";
  const anchor = useRef<HTMLButtonElement>(null);
  const last = useRef<HTMLButtonElement | null>(null);
  const wasViewing = useRef(false);
  const drag = useRef(0);
  const skipClick = useRef(false);

  useEffect(() => {
    if (!viewing) {
      const next = wasViewing.current ? last.current : null;
      (next?.isConnected ? next : anchor.current)?.focus({ preventScroll: true });
    }
    wasViewing.current = viewing;
  }, [viewing]);
  useEffect(() => {
    setHighlight(0);
    expand(false);
    setMessage("");
  }, [id]);
  useEffect(() => {
    if (route.step === "shot") setHighlight(route.index);
  }, [route]);
  useEffect(() => {
    if (route.step !== "flat" || !plan) return;
    const timer = setTimeout(() => dispatch({ type: "unfold" }), reduced() ? time.quick : time.fly);
    return () => clearTimeout(timer);
  }, [route, plan, dispatch]);
  function open(index: number, origin: string, node: HTMLButtonElement) {
    if (edit) {
      setHighlight(index);
      return;
    }
    last.current = node;
    setSource(origin);
    if (route.step === "flat") dispatch({ type: "unfold" });
    dispatch({ type: "shot", index });
  }
  function update(e: PointerEvent<HTMLButtonElement>, shot: string) {
    if (!edit || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    setEdited({
      ...edited,
      [shot]: {
        ...points[shot],
        x: cap((e.clientX - r.left) / r.width),
        y: cap((e.clientY - r.top) / r.height),
      },
    });
  }
  async function persist(copy: boolean) {
    try {
      if (copy) await navigator.clipboard.writeText(JSON.stringify(points, null, 2));
      else {
        const res = await fetch("/api/hotspots", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id, points }),
        });
        if (!res.ok) throw new Error();
      }
      setMessage(copy ? "Copied" : "Saved");
    } catch {
      setMessage(copy ? "Clipboard unavailable" : "Could not save");
    }
  }
  const reference = plan ?? flatIds.map((k) => residences[k].plan).find(Boolean);
  const aspect = reference ? reference.w / reference.h : 2 / 3;
  return (
    <LayoutGroup>
      <motion.div
        className="showcase"
        id="showcase"
        data-coming={!plan}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={transition(reduced() ? time.quick : time.fade)}
      >
        <div className="plan-layout" inert={viewing}>
          <nav className="plan-nav" aria-label="Furnished plans">
            <button
              className="return-btn"
              ref={anchor}
              aria-label="Back to level"
              onClick={() => dispatch({ type: "back" })}
            >
              <ArrowLeft size={19} />
              <span>Back to level</span>
            </button>
            <div className="plan-tabs" role="group" aria-label="Switch flat">
              {flatIds.map((key) => (
                <button
                  key={key}
                  aria-label={"Flat " + key}
                  aria-pressed={key === id}
                  onFocus={() => preload(key)}
                  onPointerEnter={() => preload(key)}
                  onClick={() => dispatch({ type: "flat", id: key })}
                >
                  {key}
                </button>
              ))}
            </div>
            <LevelSelect level={level} />
          </nav>
          <div className="plan-stage">
            <AnimatePresence initial={false}>
              <motion.div
                key={id}
                className="plan-paper"
                id={"plan-" + id}
                style={{ "--ratio": aspect } as CSSProperties}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition(time.fade)}
              >
                {plan ? (
                  <ResponsiveImage src={plan.src} plan alt={"Flat " + id + " furnished plan"} />
                ) : (
                  <div className="coming">
                    <ImageOff size={33} strokeWidth={1.25} />
                    <h2>Interiors coming soon</h2>
                    <p>Flat {id}</p>
                  </div>
                )}
                {shots.map((s, i) => {
                  const p = points[s.id];
                  return (
                    <button
                      className="plan-pin"
                      key={s.id}
                      data-edit={edit}
                      aria-current={i === active}
                      aria-label={"View " + (i + 1) + ", " + s.title}
                      style={{ left: p.x * 100 + "%", top: p.y * 100 + "%" }}
                      onFocus={() => setHighlight(i)}
                      onPointerEnter={() => {
                        if (!edit) setHighlight(i);
                      }}
                      onPointerDown={(e) => {
                        if (edit) {
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setHighlight(i);
                        }
                      }}
                      onPointerMove={(e) => update(e, s.id)}
                      onClick={(e) => open(i, "pin", e.currentTarget)}
                    >
                      {active === i && (
                        <i className="view-cone" style={{ transform: "rotate(" + p.lookAngleDeg + "deg)" }} />
                      )}
                      <motion.b layoutId={"pin" + s.id} transition={transition(time.photo)}>
                        {i + 1}
                      </motion.b>
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>
            {plan && <div className="orientation">Plan orientation</div>}
          </div>
          <aside className="room-panel" data-expanded={expanded} aria-label="Flat details">
            <button
              className="expand-sheet"
              aria-label={expanded ? "Collapse rooms" : "Expand rooms"}
              aria-expanded={expanded}
              onPointerDown={(e) => {
                drag.current = e.clientY;
                skipClick.current = false;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (
                  e.currentTarget.hasPointerCapture(e.pointerId) &&
                  Math.abs(e.clientY - drag.current) > 24
                ) {
                  expand(e.clientY < drag.current);
                  skipClick.current = true;
                }
              }}
              onClick={(e) => {
                if (!e.detail || !skipClick.current) expand(!expanded);
                skipClick.current = false;
              }}
            >
              <i />
              <ChevronUp size={19} />
            </button>
            <div className="flat-info">
              <div>
                <p>
                  <FloorLabel level={level} /> &nbsp; / &nbsp; {plan ? "Furnished plan" : "Flat details"}
                </p>
                <h2>Flat {id}</h2>
              </div>
              <strong>
                {areaSft.toLocaleString("en-IN")} <small>sft</small>
              </strong>
            </div>
            {edit && shots[active] && (
              <div className="editor">
                <label>
                  View {active + 1} angle{" "}
                  <input
                    type="number"
                    value={points[shots[active].id].lookAngleDeg}
                    onChange={(e) => {
                      const key = shots[active].id;
                      setEdited({
                        ...edited,
                        [key]: { ...points[key], lookAngleDeg: Number(e.target.value) },
                      });
                    }}
                  />
                </label>
                <button onClick={() => persist(true)}>Copy JSON</button>
                <button onClick={() => persist(false)}>Save</button>
                <output>{message}</output>
              </div>
            )}
            {shots.length > 0 && (
              <>
                <div className="room-caption">
                  <Images size={16} /> Interior photos <span>{String(shots.length).padStart(2, "0")}</span>
                </div>
                <div className="room-list">
                  {shots.map((s, i) => (
                    <button
                      key={s.id}
                      className="room-row"
                      aria-current={active === i}
                      onPointerEnter={() => setHighlight(i)}
                      onFocus={(e) => {
                        setHighlight(i);
                        if (
                          e.currentTarget.matches(":focus-visible") &&
                          matchMedia("(max-width:760px)").matches
                        )
                          expand(true);
                      }}
                      onClick={(e) => open(i, "thumb", e.currentTarget)}
                    >
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <motion.img
                        aria-hidden="true"
                        layoutId={"thumb" + s.id}
                        transition={transition(time.photo)}
                        src={asset(s.thumb)}
                        loading="lazy"
                        alt={s.title}
                      />
                      <b>{s.title}</b>
                      {active === i ? <MoveRight size={18} /> : <ChevronRight size={16} />}
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        </div>
        <AnimatePresence>
          {route.step === "shot" && (
            <PhotoViewer source={source} level={level} shots={shots} index={route.index} />
          )}
        </AnimatePresence>
      </motion.div>
    </LayoutGroup>
  );
}
