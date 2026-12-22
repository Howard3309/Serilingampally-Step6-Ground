"use client";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  Maximize,
  Minimize,
  Sun,
  Moon,
  Plus,
  Minus,
  RotateCcw,
  Mouse,
  Hand,
  Pointer,
  ZoomIn,
} from "lucide-react";
import { Button } from "./ui/button";
import { OrbitFallback } from "@/scene/OrbitFallback";
import { project, MODEL_URL } from "@/data/project";
import { currentLevel, showingPlans, useViewer, openFurnishedFlat } from "@/lib/viewer";
import World from "@/scene/World";
import { FlatView } from "./FlatView";
import { Showcase } from "./Showcase";
import { announcement } from "@/lib/navigation";
import { connectHistory } from "@/lib/history";
import { visibleShots } from "@/lib/navigation";
import { SharedSpaces } from "./SharedSpaces";
import { flatIds } from "@/data/flats";
import { FloorPlans } from "./FloorPlans";
import { Levels, SelectionUI } from "./Levels";

function Signature() {
  return (
    <div className="signature">
      <svg
        width="48"
        height="54"
        viewBox="0 0 48 54"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="miter"
      >
        <path d="M3 48V15L19 6V39M8 45V18l6-3.4v27M19 6l9 5v20M24 34V4.5L29 2l16 9v37m-5-3V14l-6-3.4V39M3 48l21-12 21 12M11 49l13-7.4L37 49M18 51l6-3.4 6 3.4" />
      </svg>
      <div>
        <h1>{project.locality}</h1>
        <p>
          {project.city}, {project.country}
        </p>
      </div>
    </div>
  );
}
function Compass() {
  const request = useViewer((s) => s.request);
  return (
    <button
      type="button"
      className="compass"
      title="Face the north elevation"
      aria-label="Face north elevation"
      onClick={() => request("north")}
    >
      <span id="compass-disc">
        <svg width="84" height="84" viewBox="0 0 88 88" fill="none" aria-hidden="true">
          <circle
            cx="44"
            cy="44"
            r="35"
            stroke="currentColor"
            strokeOpacity=".5"
            strokeWidth=".8"
            strokeDasharray="202 18"
            transform="rotate(-75 44 44)"
          />
          {Array.from({ length: 59 }, (_, i) => (
            <path
              key={i}
              d={"M44 12v" + ((i + 1) % 15 === 0 ? 6 : (i + 1) % 5 === 0 ? 4 : 1.8)}
              transform={"rotate(" + (i + 1) * 6 + " 44 44)"}
              stroke="currentColor"
              opacity={(i + 1) % 5 === 0 ? 1 : 0.56}
              strokeWidth=".85"
            />
          ))}
          <path d="m44 21 6 23-6-2-6 2z" fill="#f4a274" />
          <path d="m44 67-6-23 6 2 6-2z" fill="currentColor" />
          <text x="44" y="10.3" fill="currentColor" textAnchor="middle" fontSize="11.8" fontWeight="700">
            N
          </text>
        </svg>
      </span>
    </button>
  );
}

function Header() {
  const night = useViewer((s) => s.night);
  const setNight = useViewer((s) => s.setNight);
  const [max, setMax] = useState(false);
  useEffect(() => {
    const update = () => setMax(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const fullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
    else {
      const on = document.documentElement.classList.toggle("immersive");
      setMax(on);
    }
  };
  return (
    <header>
      <Signature />
      <div className="flex items-center header-controls">
        <div className="switch frosted" role="group" aria-label="Time of day">
          {[false, true].map((dark) => {
            const Icon = dark ? Moon : Sun;
            const name = dark ? "Night" : "Day";
            return (
              <Button
                key={name}
                aria-pressed={night === dark}
                aria-label={name}
                title={name}
                className="mode"
                onClick={() => setNight(dark)}
              >
                {night === dark && (
                  <motion.span
                    className="selected"
                    layoutId="mode"
                    transition={{ type: "spring", stiffness: 400, damping: 36 }}
                  />
                )}
                <Icon size={18} strokeWidth={1.8} />
                <span className="mode-text">{name}</span>
              </Button>
            );
          })}
        </div>
        <Button
          className="frosted fullscreen"
          title={max ? "Exit full screen" : "Full screen"}
          aria-label={max ? "Exit full screen" : "Full screen"}
          onClick={() => {
            fullscreen().catch(() => setMax(!!document.fullscreenElement));
          }}
        >
          {max ? <Minimize /> : <Maximize />}
        </Button>
      </div>
    </header>
  );
}

class RenderBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div role="alert" className="unavailable">
        The 3D view could not start. Check WebGL 2 and the model URL.{" "}
        <Button size="default" variant="default" onClick={() => location.reload()}>
          Retry
        </Button>
      </div>
    ) : (
      this.props.children
    );
  }
}
export default function Viewer() {
  const night = useViewer((s) => s.night);
  const request = useViewer((s) => s.request);
  const level = useViewer(currentLevel);
  const route = useViewer((s) => s.route);
  const planFirst = useViewer(showingPlans);
  const spatial = route.step === "flat" || (route.step === "shot" && route.fromModel);
  const detail = route.step !== "level" && route.step !== "overview" && route.step !== "flat";
  useEffect(connectHistory, []);
  useEffect(() => {
    if (!detail && typeof level === "number" && document.activeElement === document.body)
      document.querySelector<HTMLElement>(".level-button[aria-pressed=true]")?.focus({ preventScroll: true });
  }, [level, detail]);
  const [ready, setReady] = useState(false);
  const [live] = useState(() => {
    if (MODEL_URL) return true;
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  });
  const [stats] = useState(() => new URLSearchParams(location.search).has("stats"));
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const state = useViewer.getState(),
        { route, dispatch } = state;
      if (
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLInputElement && e.key !== "Escape")
      )
        return;
      if (e.key === "Escape") {
        e.preventDefault();
        dispatch({ type: "back" });
        return;
      }
      if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !e.shiftKey) {
        e.preventDefault();
        const up = e.key === "ArrowUp";
        state.stepFloor(up ? 1 : -1);
        return;
      }
      if (route.step === "level" && typeof route.level === "number" && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        openFurnishedFlat(flatIds[Number(e.key) - 1]);
        return;
      }
      if (route.step === "flat" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        state.request(e.key === "ArrowLeft" ? "left" : "right");
        e.preventDefault();
        return;
      }
      if (route.step !== "level" && route.step !== "overview") {
        if (route.step === "shot" || route.step === "zoneShot" || route.step === "gallery") {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            const count = visibleShots(route).length;
            dispatch({
              type: "shot",
              index: (route.index + (e.key === "ArrowLeft" ? -1 : 1) + count) % count,
            });
          }
        } else if (/^[1-4]$/.test(e.key)) {
          e.preventDefault();
          dispatch({ type: "flat", id: flatIds[Number(e.key) - 1] });
        }
        return;
      }
      const keymap: Record<string, Parameters<typeof request>[0]> = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
        "+": "closer",
        "=": "closer",
        "-": "farther",
        Home: "reset",
      };
      const key = keymap[e.key];
      if (key) {
        e.preventDefault();
        useViewer.getState().request(key);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const loaded = useCallback(() => setReady(true), []);
  return (
    <MotionConfig reducedMotion="user">
      <main data-plans={planFirst} data-night={night} data-ready={ready} data-level={level ?? "all"}>
        <div className="tower-ui" inert={detail}>
          <div className="viewport">
            <RenderBoundary>
              {live ? <World onReady={loaded} /> : <OrbitFallback onReady={loaded} />}
            </RenderBoundary>
          </div>
          {!ready && (
            <div className="loading" role="status">
              <i />
              Loading 3D view
            </div>
          )}
          <div className="shade" />
          <Header />
          <Levels />
          {planFirst
            ? typeof level === "number" && <FloorPlans level={level} live={live} />
            : !spatial && <SelectionUI />}
          {stats && (
            <output id="fps" className="fps">
              {live ? "Orbit to measure FPS" : "Cached orbit · WebGL 2 unavailable"}
            </output>
          )}
          <div className="tools" role="group" aria-label="View controls">
            <div className="zoom frosted">
              <Button aria-label="Zoom in" title="Zoom in (+)" onClick={() => request("closer")}>
                <Plus />
              </Button>
              <span />
              <Button aria-label="Zoom out" title="Zoom out (−)" onClick={() => request("farther")}>
                <Minus />
              </Button>
            </div>
            <Button
              aria-label="Reset view"
              title="Reset view (Home)"
              className="frosted reset"
              onClick={() => request("reset")}
            >
              <RotateCcw />
            </Button>
          </div>
          <Compass />
          <div className="hint">
            <span>
              <Hand className="desktop" />
              <Pointer className="touch" />
              Drag to orbit
            </span>
            <i />
            <span className="desktop">
              <Mouse />
              Scroll to zoom
            </span>
            <span className="touch">
              <ZoomIn />
              Pinch to zoom
            </span>
          </div>
        </div>
        {spatial && "id" in route && <FlatView route={route} />}
        <AnimatePresence>
          {"id" in route && !spatial && <Showcase key="interior" route={route} />}
        </AnimatePresence>
        <SharedSpaces route={route} live={live} furnished={planFirst} />
        <div className="sr-only" aria-live="polite" aria-atomic="true" id="view-status">
          {level === "terrace" ? "Terrace" : announcement(route)}
        </div>
      </main>
    </MotionConfig>
  );
}
