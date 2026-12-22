import { photoSize, planSize, sources, variant } from "@/lib/images";
import { useState } from "react";

export function ResponsiveImage({
  src,
  alt,
  plan = false,
  zoom = 1,
}: {
  src: string;
  alt: string;
  plan?: boolean;
  zoom?: number;
}) {
  const [loaded, set] = useState(false);
  const sizes = zoom > 1 ? "2048px" : plan ? planSize : photoSize;
  return (
    <picture
      className="adaptive-image"
      style={{ backgroundImage: loaded ? undefined : 'url("' + variant(src, 24) + '")' }}
    >
      <source type="image/avif" sizes={sizes} srcSet={sources(src, "avif")} />
      <img
        alt={alt}
        loading="eager"
        decoding={plan ? "sync" : "async"}
        fetchPriority="high"
        sizes={sizes}
        srcSet={sources(src, "webp")}
        src={variant(src, 1280)}
        onLoad={() => set(true)}
        data-loaded={loaded}
      />
    </picture>
  );
}
