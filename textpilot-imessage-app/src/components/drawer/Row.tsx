"use client";

import { CaretDownIcon } from "@phosphor-icons/react/CaretDown";
import { RepeatIcon } from "@phosphor-icons/react/Repeat";
import { useId, type ReactNode } from "react";
import { useSim } from "@/lib/sim/store";
import { companion, useCompanion, type Part } from "./companion";
import { isTheirs, wet, type Lead } from "./view";

type Item = { id: string; key: string; messageId?: string };

/** What the margin holds when it's words: a topic or a day. */
export function Margin({ lead }: { lead: Lead }) {
  return (
    <span className="drawer-lead">
      {lead.first && <span aria-hidden="true">{lead.short}</span>}
      <span className="sr-only">{lead.full}</span>
    </span>
  );
}

/** “9 AM” never breaks in two. */
const whole = (text: string) => text.replace(/(\d) (?=[AP]M\b)/g, "$1\u00a0");

export function Title({ id, children }: { id?: string; children: string }) {
  return (
    <span className="drawer-text">
      <span id={id} className="drawer-ink" data-part="title">
        {whole(children)}
      </span>
    </span>
  );
}

/** A quieter line under the title. */
export function Note({ part, repeats, children }: { part?: Part; repeats?: boolean; children: string }) {
  return (
    <span className="drawer-note">
      <span data-part={part}>{whole(children)}</span>
      {repeats && <RepeatIcon className="drawer-repeat" size={12} weight="bold" aria-hidden="true" />}
    </span>
  );
}

/** One line of the page. Opening it shows where it came from and what can be done about it. */
export function Row({
  id,
  item,
  named = true,
  margin,
  look,
  children,
  more,
}: {
  /** Different from the item's own id when it's on the page more than once. */
  id?: string;
  item: Item;
  /** This is the row that stands for the item. Only one can. */
  named?: boolean;
  margin: ReactNode;
  look?: "next" | "past";
  children: ReactNode;
  more: () => ReactNode;
}) {
  const row = id ?? item.id;
  const open = useCompanion((s) => s.open === row);
  const fresh = useSim((s) => wet(s.world).has(item.id));
  const region = useId();

  return (
    <li
      className="drawer-row"
      data-flow
      data-row={row}
      data-look={look}
      data-pen={isTheirs(item) ? (fresh ? "wet" : "dry") : undefined}
      {...(named ? { "data-item-id": item.id, "data-item": item.key } : null)}
    >
      {margin}
      <div className="drawer-body">
        <button
          type="button"
          className="drawer-fact"
          aria-expanded={open}
          aria-controls={open ? region : undefined}
          onClick={() => companion().setOpen(open ? null : row)}
        >
          {children}
          <CaretDownIcon className="drawer-caret" size={10} weight="bold" aria-hidden="true" />
        </button>
        {open && (
          <div id={region} className="drawer-more" data-reveal>
            <div className="drawer-more-in">{more()}</div>
          </div>
        )}
      </div>
    </li>
  );
}
