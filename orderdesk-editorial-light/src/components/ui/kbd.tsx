"use client";

import clsx from "clsx";
import { Fragment } from "react";
import { keyLabels } from "@/lib/commands";
import { useIsMac } from "@/lib/hooks";

/** A shortcut as keycaps: <Kbd keys="mod+k" />, <Kbd keys="g i" />. */
export function Kbd({
  keys,
  onInk = false,
  className,
}: {
  keys: string;
  /** For a dark button, where white caps would outshine its words. */
  onInk?: boolean;
  className?: string;
}) {
  const mac = useIsMac();
  return (
    <span className={clsx("inline-flex items-center gap-1 text-micro text-ink-3", className)}>
      {keyLabels(keys, mac).map((chord, i) => (
        <Fragment key={i}>
          {i > 0 ? <span>then</span> : null}
          {chord.map((key) => (
            <kbd
              key={key}
              className={clsx(
                "inline-flex h-5 min-w-5 items-center justify-center rounded-tag border px-1 font-sans font-medium",
                onInk ? "border-paper/30 text-paper/80" : "border-line-2 bg-paper text-ink-2",
              )}
            >
              {key}
            </kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}

/**
 * The shortcut inside the button it belongs to, so people learn it on the job.
 * Only where there is a keyboard, and not part of the button's name.
 */
export const KeyHint = ({ keys, onInk }: { keys: string; onInk?: boolean }) => (
  <span aria-hidden="true" className="inline-flex touch:hidden">
    <Kbd keys={keys} onInk={onInk} />
  </span>
);
