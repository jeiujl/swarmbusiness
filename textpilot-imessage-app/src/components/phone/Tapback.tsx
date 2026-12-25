import { SITE } from "@/content/site";
import type { Tapback } from "@/lib/sim/types";
import { TapbackGlyph, TAPBACKS } from "./TapbackGlyph";

/** A reaction, stuck to the corner of the message it belongs to. */
export function TapbackBadge({ id, by }: { id: Tapback; by: "me" | "pilot" }) {
  const did = TAPBACKS.find((t) => t.id === id)?.did;
  return (
    <span className="phone-badge" data-by={by} role="img" aria-label={`${by === "me" ? "You" : SITE.name} ${did} this`} key={id}>
      <TapbackGlyph id={id} size={18} />
    </span>
  );
}
