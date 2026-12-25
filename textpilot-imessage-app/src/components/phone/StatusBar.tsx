import { fmtTime } from "@/lib/sim/clock";
import type { SimTime } from "@/lib/sim/types";
import { Battery, Signal, Wifi } from "./glyphs";

/** Each digit rides on its own reel, so a clock that skips ahead rolls there. */
function Reel({ digit }: { digit: number }) {
  return (
    <span className="phone-reel">
      <span className="phone-reel-strip" style={{ transform: `translateY(${digit * -10}%)` }} />
    </span>
  );
}

/** The top of an iPhone screen, showing the conversation's own time. */
export function StatusBar({ now }: { now: SimTime }) {
  const [hours, minutes] = fmtTime(now, "bare").split(":");
  return (
    <div className="phone-status" aria-hidden="true">
      <span className="phone-clock">
        {/* Keyed from the right, so nine to ten adds a digit in front. */}
        {[...hours].map((n, i) => (
          <Reel key={`h${hours.length - i}`} digit={Number(n)} />
        ))}
        <span className="phone-colon">:</span>
        {[...minutes].map((n, i) => (
          <Reel key={`m${i}`} digit={Number(n)} />
        ))}
      </span>
      <span className="phone-status-icons">
        <Signal />
        <Wifi />
        <Battery />
      </span>
    </div>
  );
}
