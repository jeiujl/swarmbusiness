import { Truck } from "lucide-react";
import { Button } from "@/components/ui";
import { findSource } from "@/components/workbench/bench";
import { notCarried } from "./actions";
import type { LineView } from "./line-view";

/**
 * What every question about an item ends in, and every search for one: somebody
 * else may have it, or the quote says that we do not carry it.
 */
export function NotOurs({
  n,
  quiet = false,
  onSource,
  onNotCarried,
}: {
  /** Position of the line. Absent while it is still being put on the order. */
  n?: number;
  /** Beside answers that are more likely. */
  quiet?: boolean;
  onSource: () => void;
  onNotCarried: () => void;
}) {
  const variant = quiet ? "quiet" : "secondary";
  const line = n === undefined ? "" : ` line ${n}`;
  return (
    <>
      <Button size="sm" variant={variant} aria-label={line && `Find a source for${line}`} icon={<Truck className="size-3.5" />} onClick={onSource}>
        Find a source
      </Button>
      <Button size="sm" variant={variant} aria-label={line && `We don't carry it,${line}`} onClick={onNotCarried}>
        We don&apos;t carry it
      </Button>
    </>
  );
}

/** The same for a line that stands on the order. */
export const NotOursOn = ({ view, quiet }: { view: LineView; quiet?: boolean }) => (
  <NotOurs n={view.n} quiet={quiet} onSource={() => findSource(view.line.id)} onNotCarried={() => notCarried(view)} />
);
