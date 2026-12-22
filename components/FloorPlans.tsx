import { ArrowLeft, ArrowUpRight, Box, ZoomIn, ZoomOut } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { asset } from "@/lib/asset";
import layout from "@/data/typical-layout.json";
import { flatsForFloor, levelLabel, type FlatId } from "@/data/flats";
import { preload } from "@/lib/images";
import { openFurnishedFlat, useViewer } from "@/lib/viewer";

export function FloorBoard({
  level,
  live,
  children,
}: {
  level: number | "ground";
  live: boolean;
  children: ReactNode;
}) {
  const { clearSelection, setModelView } = useViewer.getState();
  const ground = level === "ground";
  return (
    <section className="floor-board" aria-label={levelLabel(level) + " furnished plans"}>
      <nav className="board-head">
        <button onClick={clearSelection} aria-label="Back to tower">
          <ArrowLeft size={17} />
          <span>Tower</span>
        </button>
        <div>
          <h2>{ground ? "Common areas" : levelLabel(level)}</h2>
          <p>{ground ? "Ground floor · Select a space" : "Select a flat to explore"}</p>
        </div>
        <button className="model-toggle" onClick={() => setModelView(true)}>
          <Box size={17} />
          {live ? "3D view" : "Tower view"}
        </button>
      </nav>
      {children}
    </section>
  );
}

/** One registration serves the live section, cached orbit and measured overhead view. */
export function FloorSurface({ level }: { level: number }) {
  const [x0, y0, width, height] = layout.bounds;
  return (
    <div className="floor-plates overhead-floor" style={{ aspectRatio: width + "/" + height }}>
      <img
        className="shared-passage"
        src={asset("/flats/typical/passage.webp")}
        alt="10-foot common corridor, passenger lift, service lift and both staircases"
        draggable={false}
      />
      {flatsForFloor(level).map(({ id, area, facing }) => {
        const [x, y, w, h] = layout.flats[id].rect;
        const plan = (
          <div className="flat-mini">
            <img
              src={asset("/flats/typical/" + id + ".webp")}
              alt={"Furnished plan of flat " + id}
              draggable={false}
            />
          </div>
        );
        return (
          <div
            key={id}
            className="flat-tile"
            data-flat={id}

            id={"anchor-" + id}
            style={{
              left: ((x - x0) * 100) / width + "%",
              top: ((y - y0) * 100) / height + "%",
              width: (w * 100) / width + "%",
              height: (h * 100) / height + "%",
            }}
          >
            {
              <button
                className="unit-marker"
                type="button"
                aria-label={
                  "Flat " +
                  id +
                  ", " +
                  area.toLocaleString("en-IN") +
                  " sft, " +
                  facing +
                  " facing. Open furnished plan"
                }
                onClick={() => openFurnishedFlat(id)}
                onFocus={() => preload(id)}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") preload(id);
                }}
              >
                {plan}
                <div className="flat-caption">
                  <strong>{id}</strong>
                  <span>{area.toLocaleString("en-IN")} sft</span>
                  <ArrowUpRight size={14} />
                </div>
              </button>
            }
          </div>
        );
      })}
    </div>
  );
}
export function FloorPlans({ level, live }: { level: number; live: boolean }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const el = viewport.current;
    if (el) {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    }
  }, [zoom, level]);
  return (
    <FloorBoard level={level} live={live}>
      <div className="board-canvas">
        <div className="plan-scroll" ref={viewport}>
          <div className="plan-space" style={{ width: zoom * 100 + "%", height: zoom * 100 + "%" }}>
            <FloorSurface level={level} />
          </div>
        </div>
        <button
          type="button"
          className="expand-plate"
          onClick={() => setZoom(zoom === 1 ? 2.25 : 1)}
          aria-label={zoom === 1 ? "Enlarge full plan" : "Fit full plan"}
        >
          {zoom === 1 ? <ZoomIn size={20} /> : <ZoomOut size={20} />}
        </button>
      </div>
    </FloorBoard>
  );
}
