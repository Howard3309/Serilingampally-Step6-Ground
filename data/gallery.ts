import { commonShots, findZone, type Point, type Zone } from "./common";
import site from "./flats/site.generated.json";
import parking from "./flats/basement.generated.json";
import type { Shot } from "./flats/media";

import { paper } from "./stilt";
// Register the drawing trace to the orthographic render using the outside
// corners of the stilt block. CAD sheets and perspective views use other axes.
export function furnishedUV([u, v]: Point): Point {
  return [(u - paper[0]) / paper[2], (v - paper[1]) / paper[3]];
}

export const furnishedGround = { ...site.plan, src: "/flats/stilt/plan-2048.webp" };
const overhead: Shot = {
  id: "site-plan",
  title: "Furnished site plan",
  room: "Ground",
  src: furnishedGround.src,
  thumb: furnishedGround.src.replace("-2048.webp", "-320.webp"),
  x: 0.5,
  y: 0.5,
  lookAngleDeg: 0,
};
export const parkingShots: Shot[] = parking.shots;
export const siteShots: Shot[] = [
  overhead,
  ...site.shots.map((shot, i) => (i < 2 ? { ...shot, title: shot.title + " · Design reference" } : shot)),
];
export const groundGallery = [
  ...siteShots.slice(0, 3),
  ...commonShots,
  ...parkingShots,
  ...siteShots.slice(3),
];
export const galleryFor = (level: "ground" | "basement" | "basement-2") =>
  level === "ground" ? groundGallery : parkingShots;

// Only direct camera locations belong on the CAD editor. Related photos
// are references, not additional camera positions or newly asserted rooms.
const related: Record<string, string> = {
  entrance: "lobby",
  "rear-service": "kitchen",
  "office-west": "office-east",
  "men-2": "men-1",
  "men-3": "men-1",
  women: "men-1",
  "passenger-lift": "lift-lobby",
  "service-lift": "lift-lobby",
  "stair-1": "lift-lobby",
};
export function photosFor(z: Zone): Shot[] {
  if (z.hotspots.length) return z.hotspots;
  if (z.id === "entry" || z.id === "exit") return parkingShots;
  if (z.id.startsWith("drive-") || z.id === "stair-2") return siteShots.slice(0, 3);
  return findZone(related[z.id])?.hotspots ?? [];
}
export function referenceNote(z: Zone) {
  if (z.hotspots.length) return "";
  if (z.id === "entry" || z.id === "exit") return "Related view · Basement parking";
  if (z.id.startsWith("drive-") || z.id === "stair-2") return "Full site view";
  if (related[z.id] === "men-1") return "Representative washroom";
  if (related[z.id] === "office-east") return "Representative office";
  const source = findZone(related[z.id]);
  return source ? "Related view · " + source.name : "";
}
