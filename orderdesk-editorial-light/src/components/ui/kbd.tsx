"use client";

import clsx from "clsx";
import { Fragment } from "react";
import { keyLabels } from "@/lib/commands";
import { useIsMac } from "@/lib/hooks";

/** A shortcut as keycaps: <Kbd keys="mod+k" />, <Kbd keys="g i" />. */
export function Kbd({ keys, className }: { keys: string; className?: string }) {
  const mac = useIsMac();
  return (
    <span className={clsx("inline-flex items-center gap-1 text-micro text-ink-3", className)}>
      {keyLabels(keys, mac).map((chord, i) => (
        <Fragment key={i}>
          {i > 0 ? <span>then</span> : null}
          {chord.map((key) => (
            <kbd
              key={key}
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-tag border border-line-2 bg-paper px-1 font-sans font-medium text-ink-2"
            >
              {key}
            </kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
