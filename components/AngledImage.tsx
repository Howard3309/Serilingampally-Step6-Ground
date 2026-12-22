import { asset } from "@/lib/asset";
import { useViewer } from "@/lib/viewer";
import type { FlatId } from "@/data/flats";

// A complete download can still take a few frames to decode at 4K.
// Keep the model underneath until the browser can paint the actual image.
async function ready(image: HTMLImageElement) {
  const source = image.currentSrc;
  try {
    await image.decode();
  } catch {
    // A mobile breakpoint change can cancel an in-flight decode.
    if (!image.complete || !image.naturalWidth) return;
  }
  if (!image.isConnected || image.currentSrc !== source) return;
  image.dataset.decoded = "true";
  useViewer.getState().artLoaded();
}

export function AngledImage({ id }: { id: FlatId | "ground" }) {
  const url = (width: number) => asset("/flats/angled/" + id + "-" + width + ".webp");
  return (
    <picture className="angle-art" id={"angle-" + id}>
      <source media="(max-width: 760px)" srcSet={url(1440)} />
      <img
        alt=""
        draggable={false}
        decoding="sync"
        fetchPriority="high"
        src={url(4096)}
        onLoad={(e) => void ready(e.currentTarget)}
      />
    </picture>
  );
}
