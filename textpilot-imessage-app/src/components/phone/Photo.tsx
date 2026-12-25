import type { BubbleSide } from "@/lib/bubble";
import type { PhotoId } from "@/lib/sim/types";

/** A photo in the thread. */
export function Photo({ id, alt, side, tail }: { id: PhotoId; alt: string; side: BubbleSide; tail: boolean }) {
  return (
    <div className="phone-photo" role="img" aria-label={alt} data-shape="" data-photo={id} data-side={side} data-tail={tail} style={{ height: 200, background: "#cdbfa8" }} />
  );
}
