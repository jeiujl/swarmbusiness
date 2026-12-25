"use client";

import { Fragment } from "react";
import { keyCaps, spokenKeys } from "@/lib/shortcuts";
import { useIsMac } from "@/store/shortcuts";
import { Kbd } from "./kbd";

/** A shortcut as key caps: `<Keys keys="mod+k" />` shows ⌘ K on a Mac and Ctrl K everywhere else. */
export function Keys({ keys }: { keys: string }) {
  const mac = useIsMac();
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span className="sr-only">{spokenKeys(keys, mac)}</span>
      {keyCaps(keys, mac).map((press, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <span aria-hidden="true" className="text-xs text-muted">
              then
            </span>
          )}
          {press.map((cap) => (
            <span key={cap} aria-hidden="true" className="contents">
              <Kbd>{cap}</Kbd>
            </span>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
