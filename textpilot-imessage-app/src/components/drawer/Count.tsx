"use client";

import { useLayoutEffect, useRef } from "react";
import { useCompanion } from "./companion";
import { roll } from "./ink";
import { isCalm, land } from "./springs";

/** A number that rolls over when it changes. */
export function Count({ n, of }: { n: number; /** The section it counts. */ of?: string }) {
  const digits = useRef<HTMLSpanElement>(null);
  const epoch = useCompanion((s) => s.epoch);
  const last = useRef({ n, epoch });

  useLayoutEffect(() => {
    const was = last.current;
    last.current = { n, epoch };
    if (digits.current && was.n !== n && was.epoch === epoch) roll(digits.current, was.n, n);
  }, [n, epoch]);

  return (
    <span className="drawer-count" data-of={of}>
      <span ref={digits} className="drawer-count-n">
        {n}
      </span>
    </span>
  );
}

/** How many new things are waiting to be looked at. Nothing at all when there aren't any. */
export function NewCount({ n }: { n: number }) {
  return n > 0 ? <Pill n={n} /> : null;
}

function Pill({ n }: { n: number }) {
  const pill = useRef<HTMLSpanElement>(null);
  // It's only ever put on the page because something has just landed.
  useLayoutEffect(() => {
    pill.current!.animate([{ transform: isCalm() ? "none" : "scale(0.4)", opacity: 0 }, { transform: "none", opacity: 1 }], land);
  }, []);
  return (
    <span ref={pill} className="drawer-new">
      <Count n={n} />
    </span>
  );
}
