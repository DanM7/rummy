import type { CSSProperties } from "react";
import { place, type SourceBox } from "@/lib/kitchen-sprites";

type Props = {
  src: string;
  alt: string;
  /** Where the sprite sits in the reference image; move it by passing a different box. */
  box: SourceBox;
  style?: CSSProperties;
};

export function KitchenSprite({ src, alt, box, style }: Props) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      draggable={false}
      className="pointer-events-none select-none [image-rendering:pixelated]"
      style={{ ...place(box), ...style }}
    />
  );
}
