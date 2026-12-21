import { residences, type FlatId } from "@/data/flats";
import { asset } from "./asset";
export function variant(src: string, w: number, format = "webp") {
  return asset(src.replace(/-2048\.webp$/, "-" + w + "." + format));
}
export const widths = [640, 1280, 2048];
export const sources = (src: string, format: string) =>
  widths.map((w) => variant(src, w, format) + " " + w + "w").join(", ");
export const planSize = "(max-width: 760px) 145vw, max(740px, 95vh)";
export const photoSize = "100vw";
const cache = new Map<string, HTMLImageElement>();
export function preload(id: FlatId) {
  const { plan, shots } = residences[id];
  if (!plan || typeof Image === "undefined") return;
  for (const item of [plan, shots[0]]) {
    if (!item || cache.has(item.src)) continue;
    const img = new Image();
    img.sizes = item === plan ? planSize : photoSize;
    img.srcset = sources(item.src, "avif");
    img.src = variant(item.src, 640, "avif");
    cache.set(item.src, img);
  }
}
