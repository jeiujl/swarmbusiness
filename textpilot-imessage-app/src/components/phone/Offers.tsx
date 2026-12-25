"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { Bubble } from "@/components/ui/Bubble";
import { leaveBehind } from "./arrive";
import type { Screen } from "./screen";

/**
 * Things you could say next, drawn as texts you haven't sent yet. The one you
 * tap is the one that goes: it leaves from where it stands and the others fade.
 */
export function Offers({
  options,
  opening,
  still,
  screen,
  onPick,
}: {
  options: string[];
  /** Nothing has been said yet, and on a big screen the same texts are waiting beside the phone. */
  opening: boolean;
  /** They were there before this thread was. */
  still: boolean;
  screen: Screen;
  onPick: (text: string, el: HTMLElement) => void;
}) {
  const row = useRef<HTMLDivElement>(null);

  // Runs while the row is still in the document, just before React takes it out.
  useLayoutEffect(() => {
    const el = row.current;
    return () => {
      if (el && screen.app && screen.stage) leaveBehind(el, screen.app, screen.stage.scale);
    };
  }, [screen]);

  return (
    <div ref={row} className="phone-row phone-offers" role="group" aria-label="Quick replies" data-row="offers" data-side="right" data-testid="offers" data-opening={opening || undefined} data-still={still || undefined}>
      {options.map((text, i) => (
        <Bubble
          as="button"
          tone="tint"
          key={text}
          style={{ "--i": i } as CSSProperties}
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
            e.currentTarget.dataset.sent = "";
            onPick(text, e.currentTarget);
          }}
        >
          {text}
        </Bubble>
      ))}
    </div>
  );
}
