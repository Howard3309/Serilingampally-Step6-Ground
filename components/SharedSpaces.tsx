import { AngledImage } from "./AngledImage";
import { groundPhotoPoints, groundRegions } from "@/data/angledGround";
import { useGroundGestures } from "./useGroundGestures";
import { useState, useEffect, useRef } from "react";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Map,
  Camera,
  Images,
  Box,
  Play,
  ZoomIn,
  ZoomOut,
  X,
  ImageOff,
} from "lucide-react";
import { FloorBoard } from "./FloorPlans";
import {
  furnishedUV,
  furnishedGround,
  photosFor,
  referenceNote,
  galleryFor,
  groundGallery,
} from "@/data/gallery";
import { zones, findZone, groundPlan, groundUV, commonShots, type Zone } from "@/data/common";
import { parkingTargets } from "@/architecture/sectionRooms";
import { basementPlan, printedParking, bays } from "@/data/basement";
import { levelLabel, isBasement } from "@/data/levels";
import { useViewer } from "@/lib/viewer";
import type { Route } from "@/lib/navigation";
import { time, transition } from "@/lib/motion";
import { PhotoViewer } from "./PhotoViewer";
import { ResponsiveImage } from "./ResponsiveImage";
import { paper, plot, outline, type XY } from "@/data/stilt";
import { asset } from "@/lib/asset";

const dispatch = useViewer.getState().dispatch;
const back = () => dispatch({ type: "back" });
const openZone = (zone: string) => dispatch({ type: "zone", zone });
const drawing = () => dispatch({ type: "drawing" });
const path = (zone: Zone, project = groundUV) =>
  zone.polygon
    .map((p) =>
      project(p)
        .map((v) => v * 1000)
        .join(","),
    )
    .join(" ");
const edit = () =>
  process.env.NODE_ENV === "development" && new URLSearchParams(location.search).get("hotspots") === "edit";

function ZoneList({ highlight, pick }: { highlight: string; pick: (id: string) => void }) {
  return (
    <div className="zones-list" onPointerLeave={() => pick("")}>
      {zones.map((z, i) => {
        const shot = photosFor(z)[0];
        return (
          <button
            type="button"
            key={z.id}
            data-zone={z.id}
            data-highlight={highlight === z.id}
            onPointerEnter={() => pick(z.id)}
            onFocus={() => pick(z.id)}
            onBlur={() => pick("")}
            onClick={() => openZone(z.id)}
          >
            {shot ? (
              <img loading="lazy" alt="" src={asset(shot.thumb)} />
            ) : (
              <span className="zone-number">{String(i + 1).padStart(2, "0")}</span>
            )}
            <span>
              {z.name}
              {z.id.startsWith("drive-") && " · " + z.id[6].toUpperCase() + z.id.slice(7)}
              {z.id.startsWith("stair-") && (z.id === "stair-1" ? " · Central" : " · South")}
              {z.id.startsWith("office-") && (z.id === "office-west" ? " · West" : " · East")}
              {z.area && <small>{z.area}</small>}
            </span>
            {z.image ? <Camera size={15} /> : <ChevronRight size={16} />}
          </button>
        );
      })}
    </div>
  );
}
function Walkthrough() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [play, setPlay] = useState(false);
  function start() {
    setPlay(true);
    dialog.current?.showModal();
  }
  return (
    <>
      <button className="film-btn" onClick={start}>
        <Play size={15} />
        Walkthrough
      </button>
      <dialog
        ref={dialog}
        className="tour-film"
        aria-label="Common areas walkthrough"
        onClose={() => setPlay(false)}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <button aria-label="Close walkthrough" onClick={() => dialog.current?.close()}>
          <X size={20} />
        </button>
        {play && (
          <video
            controls
            autoPlay
            playsInline
            src={asset("/walkthrough.mp4")}
            aria-label="Common areas walkthrough"
          />
        )}
      </dialog>
    </>
  );
}

function Directory({ live, furnished }: { live: boolean; furnished: boolean }) {
  const [highlight, set] = useState(""),
    [tip, move] = useState<[number, number] | null>(null);
  const active = findZone(highlight);
  useEffect(() => {
    const store = useViewer.getState();
    store.hoverSpace(furnished ? null : highlight || null);
    return () => store.hoverSpace(null);
  }, [highlight, furnished]);
  const [expanded, toggle] = useState(false);
  const gestureLayer = useGroundGestures(!furnished);
  const overlay = (
    <svg
      ref={gestureLayer}
      className={furnished ? "furnished-hits" : "zone-footprints"}
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden="true"
      onPointerLeave={() => {
        set("");
        move(null);
      }}
    >
      {zones.map((z) => (
        <polygon
          key={z.id}
          id={"foot-" + z.id}
          data-static={furnished ? true : undefined}
          data-model={furnished ? undefined : path(z, furnishedUV)}
          data-photo={furnished ? undefined : groundPhotoPoints(z.id)}
          points={path(z, furnishedUV)}
          data-lit={highlight === z.id}
          data-gallery={!!z.image}
          onPointerEnter={() => set(z.id)}
          onPointerMove={(e) => move([e.clientX, e.clientY])}
          onClick={() => openZone(z.id)}
        />
      ))}
      {active && !furnished && (
        <>
          <polygon className="room-edge model-edge" points={path(active, furnishedUV)} />
          <polygon className="room-edge photo-edge" points={groundPhotoPoints(active.id)} />
        </>
      )}
    </svg>
  );
  const tooltip = tip && active && (
    <div
      role="tooltip"
      className="zone-tip"
      style={{
        left: Math.max(8, Math.min(tip[0] + 12, innerWidth - 206)),
        top: Math.max(8, tip[1] - 73),
      }}
    >
      {active.name}
      {active.area && <small>{active.area}</small>}
    </div>
  );
  const directory = (
    <aside className="directory frosted" data-open={expanded} aria-label="Ground zones">
      <header>
        <div>
          <small>{furnished ? "GROUND FLOOR" : "GROUND"}</small>
          <h2>{furnished ? "Spaces" : "Common areas"}</h2>
        </div>
        <button aria-label="Open ground plan" title="Architect's drawing" onClick={drawing}>
          <Map size={19} />
        </button>
      </header>
      <ZoneList
        highlight={highlight}
        pick={(v) => {
          set(v);
          move(null);
        }}
      />
      {!furnished && (
        <button className="open-drawing room-gallery" onClick={() => dispatch({ type: "gallery" })}>
          <Images size={16} /> All renders <b>{groundGallery.length}</b>
        </button>
      )}
      <button className="open-drawing" onClick={drawing}>
        <Map size={17} />
        Architect’s drawing
        <ArrowUpRight size={16} />
      </button>
    </aside>
  );
  if (!furnished)
    return (
      <>
        <div
          className="ground-projection"
          id="ground-projection"
          data-live={live}
          style={{ width: paper[2], height: paper[3] }}
        >
          <AngledImage id="ground" />
          {active && (
            <div key={active.id} className="lifted-region">
              <picture>
                <source media="(max-width: 760px)" srcSet={asset("/flats/angled/ground-1440.webp")} />
                <img
                  alt=""
                  draggable={false}
                  src={asset("/flats/angled/ground-4096.webp")}
                  style={{
                    clipPath:
                      "polygon(" +
                      groundRegions[active.id].map(([x, y]) => x / 12 + "% " + y / 8.74 + "%").join(",") +
                      ")",
                  }}
                />
              </picture>
            </div>
          )}
          {overlay}
        </div>
        {tooltip}
        <div className="ground-menu">
          <button
            type="button"
            className="spaces-toggle frosted"
            aria-expanded={expanded}
            onClick={() => toggle(!expanded)}
          >
            {expanded ? <X size={16} /> : <Map size={16} />} {expanded ? "Close" : "Spaces"}
          </button>
          {directory}
        </div>
      </>
    );
  return (
    <FloorBoard level="ground" live={live}>
      <div className="ground-board">
        <div className="site-canvas">
          <div
            className="ground-picture"
            style={{ aspectRatio: String(furnishedGround.w / furnishedGround.h) }}
          >
            <ResponsiveImage
              plan
              src={furnishedGround.src}
              alt="Furnished ground floor, courtyards and driveways"
            />
            {overlay}
            <button
              type="button"
              className="open-overhead"
              onClick={() => dispatch({ type: "gallery" })}
              title="Open zoomable floor plan"
              aria-label="Open zoomable floor plan"
            >
              <ZoomIn size={18} />
            </button>
          </div>
        </div>
        <div className="ground-actions">
          <button className="all-renders" onClick={() => dispatch({ type: "gallery" })}>
            <Images size={16} />
            All renders <b>{groundGallery.length}</b>
          </button>
          <button onClick={() => dispatch({ type: "gallery", index: 1 })}>
            <Box size={16} />
            45° reference
          </button>
          <Walkthrough />
        </div>
        {directory}
      </div>
      {tooltip}
    </FloorBoard>
  );
}

function CommonEditor() {
  const [points, update] = useState(() =>
    Object.fromEntries(commonShots.map(({ id, x, y, lookAngleDeg }) => [id, { x, y, lookAngleDeg }])),
  );
  const [active, choose] = useState(commonShots[0]?.id),
    [message, msg] = useState("");
  if (!active) return null;
  const limit = (n: number) => Math.min(1, Math.max(0, +n.toFixed(5)));
  async function save(copy: boolean) {
    try {
      if (copy) await navigator.clipboard.writeText(JSON.stringify(points, null, 2));
      else if (
        !(
          await fetch("/api/hotspots", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ id: "common", points }),
          })
        ).ok
      )
        throw Error();
      msg(copy ? "Copied" : "Saved");
    } catch {
      msg("Could not save");
    }
  }
  return (
    <>
      {commonShots.map(({ id, title }, i) => (
        <button
          key={id}
          className="plan-pin"
          data-edit="true"
          aria-current={active === id}
          aria-label={title}
          style={{ left: points[id].x * 100 + "%", top: points[id].y * 100 + "%" }}
          onPointerDown={(e) => {
            choose(id);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const r = e.currentTarget.parentElement!.getBoundingClientRect();
            update({
              ...points,
              [id]: {
                ...points[id],
                x: limit((e.clientX - r.x) / r.width),
                y: limit((e.clientY - r.y) / r.height),
              },
            });
          }}
        >
          {active === id && (
            <i className="view-cone" style={{ transform: "rotate(" + points[id].lookAngleDeg + "deg)" }} />
          )}
          <b>{i + 1}</b>
        </button>
      ))}
      <div className="common-editor">
        <input
          aria-label="Angle"
          type="number"
          value={points[active].lookAngleDeg}
          onChange={(e) =>
            update({ ...points, [active]: { ...points[active], lookAngleDeg: +e.target.value } })
          }
        />
        <button onClick={() => save(true)}>Copy JSON</button>
        <button onClick={() => save(false)}>Save</button>
        <span>{message}</span>
      </div>
    </>
  );
}
function Drawing({ level }: { level: Extract<Route, { step: "drawing" }>["level"] }) {
  const ground = level === "ground",
    plan = ground ? groundPlan : basementPlan;
  const [highlight, set] = useState(""),
    [zoom, scale] = useState(1);
  const focus = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    focus.current?.focus({ preventScroll: true });
  }, []);
  const label = ground ? "Common areas" : levelLabel(level);
  return (
    <div className="drawing" data-parking={!ground}>
      <nav>
        <button ref={focus} onClick={back} aria-label="Back to level">
          <ArrowLeft size={20} />
        </button>
        <h2>{label}</h2>
        <div>
          <button aria-label="Zoom out" onClick={() => scale(Math.max(1, zoom - 0.5))}>
            <ZoomOut size={19} />
          </button>
          <button aria-label="Zoom in" onClick={() => scale(Math.min(4, zoom + 0.5))}>
            <ZoomIn size={19} />
          </button>
        </div>
      </nav>
      <div className="drawing-scroll">
        {plan ? (
          <div
            className="drawing-sheet"
            style={{
              width: "calc(min(100cqw," + (92 * plan.w) / plan.h + "cqh) * " + zoom + ")",
              aspectRatio: String(plan.w / plan.h),
            }}
          >
            <ResponsiveImage plan src={plan.src} alt={label + " plan"} zoom={zoom} />
            {ground &&
              (edit() ? (
                <CommonEditor />
              ) : (
                <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" onPointerLeave={() => set("")}>
                  {zones.map((z) => (
                    <polygon
                      key={z.id}
                      points={path(z)}
                      data-lit={highlight === z.id}
                      data-gallery={!!z.image}
                      onPointerEnter={() => set(z.id)}
                      onClick={() => openZone(z.id)}
                    >
                      <title>
                        {z.name} {z.area}
                      </title>
                    </polygon>
                  ))}
                </svg>
              ))}
          </div>
        ) : (
          <p>Plan coming soon</p>
        )}
      </div>
      {ground ? (
        <ZoneList highlight={highlight} pick={set} />
      ) : (
        <footer>
          Basement 01 &amp; 02 &nbsp; · &nbsp; {printedParking} spaces listed on the shared sheet
        </footer>
      )}
    </div>
  );
}

function ZoneView({ route }: { route: Extract<Route, { zone: string }> }) {
  const z = findZone(route.zone)!,
    shots = photosFor(z),
    note = referenceNote(z),
    focus = useRef<HTMLButtonElement>(null),
    active = route.step === "zoneShot";
  useEffect(() => {
    if (!active) focus.current?.focus({ preventScroll: true });
  }, [active]);
  return (
    <LayoutGroup>
      <article className="zone-view" inert={active}>
        <div className="zone-visual">
          {shots[0] ? (
            <button
              aria-label={"Open " + z.name + " photo 1"}
              onClick={() => dispatch({ type: "shot", index: 0 })}
            >
              <motion.div layoutId={"zone" + shots[0].id} transition={transition(time.photo)}>
                <ResponsiveImage src={shots[0].src} alt={shots[0].title} />
              </motion.div>
              <span>
                <ZoomIn size={18} />
                View photo
              </span>
            </button>
          ) : (
            <div className="pending">
              <ImageOff />
              <h2>Render coming soon</h2>
            </div>
          )}
        </div>
        <aside>
          <button className="return-btn" ref={focus} onClick={back}>
            <ArrowLeft size={18} />
            {route.fromPlan ? "Back to plan" : "Back to Ground"}
          </button>
          <small>GROUND &nbsp; / &nbsp; COMMON AREAS</small>
          <h1>{z.name}</h1>
          {z.area && <p>{z.area}</p>}
          {note && <p className="reference-note">{note}</p>}
          {["banquet", "dining", "tot-lot-01", "tot-lot-02"].includes(z.id) && (
            <p className="reference-note">
              Design reference · Furnishings may differ from the stilt drawing.
            </p>
          )}
          <div className="zone-thumbs">
            {shots.map((s, i) => (
              <button key={s.id} aria-label={s.title} onClick={() => dispatch({ type: "shot", index: i })}>
                <img src={asset(s.thumb)} alt={s.title} />
              </button>
            ))}
          </div>
          {groundPlan && (
            <div className="location">
              <img alt="Location on Ground plan" src={asset(groundPlan.src.replace("2048", "640"))} />
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
                <polygon points={path(z)} />
              </svg>
              {z.hotspots[0] && (
                <span
                  aria-hidden
                  className="locator"
                  style={{ left: z.hotspots[0].x * 100 + "%", top: z.hotspots[0].y * 100 + "%" }}
                />
              )}
            </div>
          )}
        </aside>
      </article>
      <AnimatePresence>
        {active && <PhotoViewer shots={shots} index={route.index} source="zone" level="ground" />}
      </AnimatePresence>
    </LayoutGroup>
  );
}

export function SharedSpaces({
  route,
  live,
  furnished,
}: {
  route: Route;
  live: boolean;
  furnished: boolean;
}) {
  const hovered = useViewer((s) => s.hoveredSpace);
  if (route.step === "gallery")
    return (
      <section className="showcase shared">
        <PhotoViewer
          shots={galleryFor(route.level)}
          source="gallery"
          level={route.level}
          index={route.index}
        />
      </section>
    );
  if (route.step === "level" && route.level === "ground")
    return <Directory live={live} furnished={furnished} />;
  if (route.step === "level" && isBasement(route.level))
    return (
      <aside className="parking-card frosted">
        <small>{levelLabel(route.level)} · 3D</small>
        <h2>{parkingTargets.find((item) => item.id === hovered)?.title ?? "Parking"}</h2>
        <p>
          {printedParking} listed · {bays.length} marked bays
        </p>
        <button className="open-drawing" onClick={drawing}>
          <Map size={17} />
          View parking plan
          <ArrowUpRight size={16} />
        </button>
        <button className="open-drawing parking-photo" onClick={() => dispatch({ type: "gallery" })}>
          <Camera size={17} />
          Parking render
          <ArrowUpRight size={16} />
        </button>
      </aside>
    );
  const overlay = route.step === "drawing" || "zone" in route;
  return (
    <AnimatePresence>
      {overlay && (
        <motion.section
          className="showcase shared"
          key={route.step === "drawing" ? route.level : "zone"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transition(time.fade)}
        >
          {route.step === "drawing" ? <Drawing level={route.level} /> : <ZoneView route={route} />}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
