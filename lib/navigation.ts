import { galleryFor, photosFor } from "@/data/gallery";
import { flatIds, residences, type FlatId } from "@/data/flats";
import { levelLabel, levelList, parseLevel, isBasement, type Level, type Basement } from "@/data/levels";
import { findZone } from "@/data/common";
export type Detail = { level: number; id: FlatId };
type GroundSelection = { level: "ground"; zone: string; fromPlan: boolean };
export type Route =
  | { step: "overview" }
  | { step: "level"; level: Level }
  | ({ step: "flat" | "plan" } & Detail)
  | ({ step: "shot"; index: number; fromModel?: true } & Detail)
  | { step: "gallery"; level: "ground" | Basement; index: number }
  | { step: "drawing"; level: "ground" | Basement }
  | ({ step: "zone" } & GroundSelection)
  | ({ step: "zoneShot"; index: number } & GroundSelection);
export type Event =
  | { type: "level"; level: Level }
  | { type: "gallery"; index?: number }
  | { type: "drawing" }
  | { type: "zone"; zone: string }
  | { type: "flat"; id: FlatId }
  | { type: "plan"; id: FlatId }
  | { type: "unfold" }
  | { type: "shot"; index: number }
  | { type: "back" }
  | { type: "reset" };
export const overview: Route = { step: "overview" };
export const hasPlan = (r: Route): r is Route & Detail => "id" in r && !!residences[r.id].plan;
export const routeLevel = (r: Route) => (r.step === "overview" ? null : r.level);
export const visibleShots = (r: Route) =>
  "id" in r
    ? residences[r.id].shots
    : r.step === "gallery"
      ? galleryFor(r.level)
      : "zone" in r
        ? photosFor(findZone(r.zone)!)
        : [];
export function reduceRoute(r: Route, e: Event): Route {
  switch (e.type) {
    case "reset":
      return overview;
    case "level":
      if (!levelList.includes(e.level)) return r;
      if (typeof e.level === "number" && (r.step === "plan" || r.step === "shot"))
        return { ...r, level: e.level };
      if (r.step === "drawing" && isBasement(r.level) && isBasement(e.level)) return { ...r, level: e.level };
      return { step: "level", level: e.level };
    case "gallery": {
      const i = e.index ?? 0;
      if (
        r.step !== "level" ||
        (r.level !== "ground" && !isBasement(r.level)) ||
        !Number.isInteger(i) ||
        !galleryFor(r.level)[i]
      )
        return r;
      return { step: "gallery", level: r.level, index: i };
    }
    case "drawing":
      return r.step === "level" && (r.level === "ground" || isBasement(r.level))
        ? { step: "drawing", level: r.level }
        : r;
    case "zone": {
      if ((r.step !== "level" && r.step !== "drawing") || r.level !== "ground" || !findZone(e.zone)) return r;
      return { step: "zone", level: r.level, zone: e.zone, fromPlan: r.step === "drawing" };
    }
    case "plan":
    case "flat":
      if (
        r.step === "overview" ||
        typeof r.level !== "number" ||
        r.step === "shot" ||
        !flatIds.includes(e.id)
      )
        return r;
      return {
        step: (e.type === "plan" || r.step === "plan") && residences[e.id].plan ? "plan" : "flat",
        id: e.id,
        level: r.level,
      };
    case "unfold":
      return r.step === "flat" && residences[r.id].plan ? { ...r, step: "plan" } : r;
    case "shot":
      if (!Number.isInteger(e.index) || !visibleShots(r)[e.index]) return r;
      if (r.step === "gallery") return { ...r, index: e.index };
      if (r.step === "zone" || r.step === "zoneShot") return { ...r, step: "zoneShot", index: e.index };
      if (r.step === "flat") return { ...r, step: "shot", index: e.index, fromModel: true };
      return r.step === "plan" || r.step === "shot" ? { ...r, step: "shot", index: e.index } : r;
    case "back":
      if (r.step === "overview" || r.step === "level") return overview;
      if (r.step === "shot") return { step: r.fromModel ? "flat" : "plan", level: r.level, id: r.id };
      if (r.step === "zoneShot") return { step: "zone", level: r.level, zone: r.zone, fromPlan: r.fromPlan };
      if (r.step === "zone" && r.fromPlan) return { step: "drawing", level: r.level };
      return { step: "level", level: r.level };
  }
}
export function fromURL(url: URL): Route {
  const p = url.searchParams,
    level = parseLevel(p.get("level"));
  if (level === undefined) return overview;
  let r: Route = { step: "level", level };
  if (typeof level === "number") {
    const id = p.get("flat") as FlatId;
    if (!flatIds.includes(id)) return r;
    r = reduceRoute(r, { type: "flat", id });
    if (p.get("view") === "plan") r = reduceRoute(r, { type: "unfold" });
  } else {
    if (p.get("view") === "plan") r = reduceRoute(r, { type: "drawing" });
    if (p.get("view") === "gallery") r = reduceRoute(r, { type: "gallery" });
    const zone = p.get("zone");
    if (zone) r = reduceRoute(r, { type: "zone", zone });
  }
  return reduceRoute(r, { type: "shot", index: Number(p.get("shot")) - 1 });
}
export function toURL(r: Route, current: URL) {
  const url = new URL(current.href),
    p = url.searchParams;
  for (const k of ["level", "flat", "zone", "view", "shot"]) p.delete(k);
  if ("level" in r) p.set("level", String(r.level));
  if ("id" in r) p.set("flat", r.id);
  if ("zone" in r) p.set("zone", r.zone);
  if (r.step === "drawing" || r.step === "plan" || r.step === "shot" || ("zone" in r && r.fromPlan))
    p.set("view", "plan");
  if (r.step === "shot" && r.fromModel) p.set("view", "3d");
  if (r.step === "gallery") p.set("view", "gallery");
  if ("index" in r) p.set("shot", String(r.index + 1));
  return url;
}
export function announcement(r: Route) {
  if (r.step === "overview") return "Tower overview";
  const label = levelLabel(r.level);
  if (r.step === "level")
    return typeof r.level === "number"
      ? label + ", select a flat"
      : r.level === "ground"
        ? "Ground, select a zone"
        : isBasement(r.level)
          ? label + ", parking"
          : label;
  if (r.step === "drawing") return label + (r.level === "ground" ? ", common area plan" : ", parking plan");
  if (r.step === "gallery") return label + ", photo " + (r.index + 1) + ", " + visibleShots(r)[r.index].title;
  const item = "zone" in r ? findZone(r.zone)!.name : "Flat " + r.id;
  const unit = label + ", " + item;
  if (r.step === "zone")
    return unit + ", " + (visibleShots(r).length ? "render gallery" : "Render coming soon");
  if (r.step === "flat") return unit + (hasPlan(r) ? "" : ", Interiors coming soon");
  if (r.step === "plan") return unit + ", furnished plan";
  return "index" in r ? unit + ", photo " + (r.index + 1) + ", " + visibleShots(r)[r.index].title : unit;
}
