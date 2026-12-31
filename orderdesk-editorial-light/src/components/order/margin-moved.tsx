import { Change } from "@/components/ui";
import { percent } from "@/lib/format";

/**
 * A margin with a price under the floor on the line: beside what it was, or beside the
 * floor where the customer named the price and it never was anything else.
 */
export function MarginMoved({ was, now, atFloor }: { was: number | null; now: number; atFloor: number }) {
  return was === null ? (
    <>
      <span className="font-medium">{percent(now)}</span>
      <span className="text-ink-2">, {percent(atFloor)} at our floor</span>
    </>
  ) : (
    <Change from={percent(was)} to={percent(now)} />
  );
}
