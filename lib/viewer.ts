import { create } from "zustand";
import { FLOOR_COUNT } from "@/data/project";
import { levelList, type Level, type FlatId } from "@/data/flats";
import { overview, reduceRoute, routeLevel, type Route, type Event } from "./navigation";
import { preload } from "./images";

export { levelList, levelLabel, type Level } from "@/data/levels";
type Action = "closer" | "farther" | "reset" | "left" | "right" | "up" | "down" | "north" | "render";
export type ViewState = {
  route: Route;
  dispatch: (event: Event) => void;
  restore: (route: Route) => void;
  artRevision: number;
  artLoaded: () => void;
  modelView: boolean;
  setModelView: (active: boolean) => void;
  night: boolean;
  setNight: (on: boolean) => void;
  action: { type: Action } | null;
  request: (type: Action) => void;
  selectedFloor: Level | null;
  hoveredSpace: string | null;
  hoverSpace: (id: string | null) => void;
  hoveredFloor: Level | null;
  hoveredFlat: FlatId | null;
  selectedFlat: FlatId | null;
  hoverFloor: (floor: Level | null) => void;
  hoverFlat: (flat: FlatId | null) => void;
  selectFlat: (flat: FlatId | null) => void;
  selectFloor: (floor: Level) => void;
  stepFloor: (delta: 1 | -1) => void;
  clearSelection: () => void;
};
// Opening a furnished plan is one navigation step. Keep explicit model links
// (and callers of selectFlat) available for the spatial pin view.
export function openFurnishedFlat(id: FlatId) {
  useViewer.getState().dispatch({ type: "plan", id });
}
export const currentLevel = (s: ViewState) => routeLevel(s.route);
export const showingPlans = (s: ViewState) =>
  !s.modelView && (typeof s.selectedFloor === "number" || s.selectedFloor === "ground");
const empty = { selectedFloor: null, selectedFlat: null, hoveredFloor: null, hoveredFlat: null };
export const useViewer = create<ViewState>((set, get) => ({
  ...empty,
  route: overview,
  hoveredSpace: null,
  hoverSpace: (hoveredSpace) => {
    if (get().hoveredSpace !== hoveredSpace) set({ hoveredSpace });
  },
  artRevision: 0,
  artLoaded: () => set((s) => ({ artRevision: s.artRevision + 1 })),
  modelView: false,
  setModelView: (modelView) => set({ modelView, hoveredFlat: null }),
  restore: (route) => {
    const selectedFloor = routeLevel(route);
    const selectedFlat = "id" in route ? route.id : null;
    if (selectedFlat) preload(selectedFlat);
    set({
      route,
      hoveredSpace: null,
      modelView:
        selectedFloor !== null && selectedFloor === get().selectedFloor
          ? get().modelView
          : typeof selectedFloor === "number" || selectedFloor === "ground",
      selectedFloor,
      selectedFlat,
      hoveredFloor: null,
      hoveredFlat:
        selectedFloor === get().selectedFloor && selectedFlat === get().hoveredFlat ? selectedFlat : null,
    });
  },
  dispatch: (event) => {
    const route = reduceRoute(get().route, event);
    if (route !== get().route || event.type === "back" || event.type === "reset") get().restore(route);
  },
  night: false,
  setNight: (night) => set({ night }),
  action: null,
  request: (type) =>
    set(
      type === "reset"
        ? { ...empty, modelView: false, route: overview, action: { type } }
        : { action: { type } },
    ),
  hoverFloor: (floor) => {
    if (get().hoveredFloor !== floor || get().hoveredFlat !== null)
      set({ hoveredFloor: floor, hoveredFlat: null });
  },
  hoverFlat: (flat) => {
    if (flat) preload(flat);
    if (
      typeof get().selectedFloor === "number" &&
      (get().hoveredFlat !== flat || get().hoveredFloor !== null)
    )
      set({ hoveredFlat: flat, hoveredFloor: null });
  },
  selectFlat: (flat) => {
    get().dispatch(flat ? { type: "flat", id: flat } : { type: "back" });
  },
  selectFloor: (level) => {
    if (level === get().selectedFloor) {
      get().setModelView(typeof level === "number" || level === "ground");
      if (level !== "terrace") get().request("render");
    }
    get().dispatch({ type: "level", level });
  },
  stepFloor: (delta) => {
    const current = get().selectedFloor;
    const next =
      current === null ? (delta === 1 ? 1 : FLOOR_COUNT) : levelList[levelList.indexOf(current) - delta];
    if (next !== undefined) get().selectFloor(next);
  },
  clearSelection: () => get().restore(overview),
}));
