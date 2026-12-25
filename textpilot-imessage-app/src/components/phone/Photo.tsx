import type { CSSProperties } from "react";
import type { BubbleSide } from "@/lib/bubble";
import type { PhotoId } from "@/lib/sim/types";
import { doorstep } from "./photos/doorstep";
import { receipt } from "./photos/receipt";

/** Portrait or landscape, in points. */
const PRINTS: Record<PhotoId, { width: number; height: number; take: () => string }> = {
  receipt: { width: 204, height: 272, take: receipt },
  doorstep: { width: 268, height: 201, take: doorstep },
};

const taken = new Map<PhotoId, string>();

/** Each one is only worked out once, however many threads show it. */
function print(id: PhotoId) {
  const found = taken.get(id) ?? PRINTS[id].take();
  taken.set(id, found);
  return found;
}

/** A photo in the thread. The picture runs on into the tail, as it does in Messages. */
export function Photo({ id, alt, side, tail }: { id: PhotoId; alt: string; side: BubbleSide; tail: boolean }) {
  const { width, height } = PRINTS[id];
  return (
    <div
      className="phone-photo"
      role="img"
      aria-label={alt}
      data-shape=""
      data-photo={id}
      data-side={side}
      data-tail={tail}
      style={{ "--photo": print(id), "--w": `${width}px`, "--h": `${height}px`, "--aspect": width / height } as CSSProperties}
    />
  );
}
