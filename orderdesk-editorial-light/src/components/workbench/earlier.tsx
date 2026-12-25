"use client";

import { Quoted } from "@/components/ui";
import { receivedLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { standingLabel, useGoTo } from "@/lib/inbox";
import { useDesk, type DeskState } from "@/lib/store";
import type { SourceDoc } from "@/lib/types";

const SHOWN = 6;

/** The start of what was in it, on one line. */
const firstWords = ({ text }: SourceDoc) => text.slice(0, 240).replace(/\s+/g, " ").trim();

const standingOf = (mark: DeskState["work"][string] | undefined): string =>
  standingLabel({ standing: mark?.setAside ? "aside" : mark?.approved ? "approved" : "todo", open: null });

/** What was pasted or dropped here before. It stays in this browser. */
export function Earlier({ className }: { className?: string }) {
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const now = useNow();
  const goTo = useGoTo();
  if (!now || docs.length === 0) return null;

  return (
    <section aria-labelledby="earlier" className={className}>
      <h2 id="earlier" className="text-body font-medium">
        Brought in earlier
      </h2>
      <ul className="mt-3 border-t border-line">
        {docs.slice(0, SHOWN).map((doc) => (
          <li key={doc.id} className="border-b border-line">
            <button
              type="button"
              onClick={() => goTo(doc.id)}
              className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-0.5 py-2.5 text-left sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto_6rem]"
            >
              <span className="truncate text-body font-medium group-hover:underline group-hover:underline-offset-2">
                {doc.title}
              </span>
              <Quoted className="truncate text-body max-sm:order-last max-sm:col-span-2">{firstWords(doc)}</Quoted>
              <span className="text-small text-ink-3 max-sm:hidden">
                {receivedLabel(doc.receivedAt, now)}
              </span>
              <span className="text-right text-small text-ink-2">{standingOf(work[doc.id])}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
