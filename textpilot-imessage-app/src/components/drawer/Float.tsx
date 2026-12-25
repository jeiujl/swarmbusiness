"use client";

import { ArrowDownIcon } from "@phosphor-icons/react/ArrowDown";
import { ArrowUpIcon } from "@phosphor-icons/react/ArrowUp";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { sim, useSim } from "@/lib/sim/store";
import type { EdgeNote } from "./live";

/** How long there is to take something back, to go and look at something, and to read what's gone. */
const UNDO_FOR = 6000;
const LOOK_FOR = 9000;
const READ_FOR = 4000;

const WHERE: Record<EdgeNote["section"], string> = {
  memory: "remembered",
  nudges: "in nudges",
  calendar: "on your calendar",
  tasks: "on your list",
};

/**
 * The one thing that floats over the page: a way back from the last tap, or
 * word of something that landed out of sight.
 */
export function Float({ note, onGo }: { note: EdgeNote | null; onGo: (id: string) => void }) {
  // Once the conversation has moved on there's no taking it back.
  const undo = useSim((s) => (s.undo && s.world.log.length === s.undo.at + 1 ? s.undo : null));
  const [past, setPast] = useState<object | null>(null);
  const [using, setUsing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const subject = undo ?? note;
  const now = subject && subject !== past ? subject : null;

  // What it said stays on it while it leaves.
  const [said, setSaid] = useState(now);
  if (now && now !== said) setSaid(now);

  useEffect(() => {
    if (!now || using) return;
    const timer = setTimeout(() => setPast(now), "label" in now ? UNDO_FOR : now.way === "gone" ? READ_FOR : LOOK_FOR);
    return () => clearTimeout(timer);
  }, [now, using]);

  // The button that was pressed went with its row. Bring the keyboard here instead of nowhere, one stop before the way back.
  useEffect(() => {
    if (undo && (!document.activeElement || document.activeElement === document.body)) box.current?.focus({ preventScroll: true });
  }, [undo]);

  return (
    <>
      <p className="sr-only" role="status">
        {undo?.label}
      </p>
      <div
        ref={box}
        className="drawer-float glass"
        data-on={now !== null}
        tabIndex={-1}
        inert={now === null}
        onPointerEnter={() => setUsing(true)}
        onPointerLeave={() => setUsing(false)}
        onFocus={(e) => setUsing(e.target.matches(":focus-visible"))}
        onBlur={() => setUsing(false)}
      >
        {said === null ? null : "label" in said ? (
          <>
            <span className="drawer-float-said">{said.label}</span>
            <button type="button" className="drawer-float-act" onClick={(e) => putBack(e.currentTarget)}>
              Undo
            </button>
          </>
        ) : said.way === "gone" ? (
          <s className="drawer-float-said">{said.title}</s>
        ) : (
          <button type="button" className="drawer-float-go" onClick={() => onGo(said.id)}>
            {said.way === "up" ? <ArrowUpIcon size={14} weight="bold" aria-hidden="true" /> : <ArrowDownIcon size={14} weight="bold" aria-hidden="true" />}
            <span className="drawer-float-said">{said.title}</span>
            <span className="drawer-float-more">{said.more ? `and ${said.more} more` : WHERE[said.section]}</span>
          </button>
        )}
      </div>
    </>
  );
}

/** Undoes the last tap, and hands the keyboard to the row that came back. */
function putBack(button: HTMLElement) {
  const page = button.closest(".drawer-frame");
  const last = sim().world.log.at(-1);
  flushSync(() => sim().undoLast());
  if (last && "key" in last) page?.querySelector<HTMLElement>(`[data-item="${CSS.escape(last.key)}"] .drawer-fact`)?.focus({ preventScroll: true });
}
