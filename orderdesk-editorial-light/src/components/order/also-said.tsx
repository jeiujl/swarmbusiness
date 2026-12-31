"use client";

import clsx from "clsx";
import { PencilLine, Plus, Reply } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button, Quoted, toast } from "@/components/ui";
import { answerThem, editText, focusSoon, pointAt, selectFact, startLine, turnTo, useBench } from "@/components/workbench/bench";
import type { RemarkId } from "@/components/workbench/marks";
import { undoable, useDesk, type OpenOrder } from "@/lib/store";
import { GUTTER, TextButton, Unfold } from "./issue-frame";
import { readPicked } from "./new-line";
import { saidBesides, type Said } from "./remarks";

/** The one thing to do about it, if there is one. */
function Step({ open, said: { id, words, step } }: { open: OpenOrder; said: Said }) {
  if (!step) return null;
  const docId = open.doc.id;
  if (step.kind === "account") {
    const charge = () => {
      const undo = undoable([docId], () => useDesk.getState().setCustomer(docId, step.customerId));
      toast({ title: `Priced for ${step.name}`, action: { label: "Undo", run: undo } });
      // The button is gone once it is done, so the keyboard stays with their words.
      focusSoon(`[data-fact="${id}"]`);
    };
    return (
      <Button size="sm" onClick={charge}>
        Use {step.name}
      </Button>
    );
  }
  if (step.kind === "line") {
    return (
      // Goods they name may as well go back, or be there already, so this is an offer and no request.
      <Button size="sm" variant="quiet" icon={<Plus className="size-3.5" />} onClick={() => startLine(readPicked(open, step.span))}>
        Add a line
      </Button>
    );
  }
  if (step.kind === "text") {
    return (
      <Button size="sm" icon={<PencilLine className="size-3.5" />} onClick={() => editText(step.row)}>
        Type in what it says
      </Button>
    );
  }
  return (
    <Button size="sm" icon={<Reply className="size-3.5" />} onClick={() => answerThem(words, step.answer)}>
      Write back
    </Button>
  );
}

/** Words of theirs that light up where they stand in the message, and show the way there. */
export function SaidWords({ id, children }: { id: RemarkId; children: ReactNode }) {
  const lit = useBench((s) => s.factId === id);
  return (
    <button
      type="button"
      data-fact={id}
      aria-pressed={lit}
      onClick={() => {
        turnTo("document");
        selectFact(id);
      }}
      className="relative -mx-1 rounded-tag px-1 text-left touch:after:absolute touch:after:-inset-x-1 touch:after:-inset-y-1.5"
    >
      <Quoted
        className={clsx(
          "underline decoration-dotted decoration-1 underline-offset-4",
          lit ? "marker decoration-transparent [--marker:var(--color-canary-2)]" : "decoration-ink-3",
        )}
      >
        {children}
      </Quoted>
    </button>
  );
}

function Sentence({ open, said }: { open: OpenOrder; said: Said }) {
  const { id, words, note } = said;
  return (
    <li
      onPointerMove={(event) => {
        if (event.movementX || event.movementY) pointAt(id);
      }}
      className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5 py-1.5"
    >
      <div className="min-w-0 flex-1 basis-64">
        <SaidWords id={id}>{words}</SaidWords>
        {note ? <p className="mt-0.5 text-small text-pretty text-ink-2">{note}</p> : null}
      </div>
      <Step open={open} said={said} />
    </li>
  );
}

/** As many as are read at a glance. */
const AT_FIRST = 6;

const NONE: RemarkId[] = [];

/** What else the message says. It holds nothing up and has no box to tick: it only has to be seen. */
export function AlsoSaid({ open, without = NONE }: { open: OpenOrder; /** Shown further up already. */ without?: RemarkId[] }) {
  const besides = useMemo(() => saidBesides(open), [open]);
  const said = besides.filter(({ id }) => !without.includes(id));
  const [all, setAll] = useState(false);
  const lit = useBench((s) => s.factId);
  const more = all ? [] : said.slice(AT_FIRST);
  // Somebody points at one of the others in the message.
  if (more.some(({ id }) => id === lit)) setAll(true);
  if (said.length === 0) return null;
  // One more takes no more room than the words that say so.
  const shown = more.length > 1 ? said.slice(0, AT_FIRST) : said;
  return (
    <Unfold>
      <section aria-labelledby="also-said" className={clsx("line-indent border-t border-line pt-3 pb-4", GUTTER)}>
        <div className="col-start-2 min-w-0">
          <h3 id="also-said" className="text-small text-ink-3">
            Also in the message
          </h3>
          <ul className="mt-0.5">
            {shown.map((one) => (
              <Sentence key={one.id} open={open} said={one} />
            ))}
          </ul>
          {shown.length < said.length ? (
            <p className="pt-1.5 text-small">
              <TextButton onClick={() => setAll(true)}>Show {said.length - shown.length} more</TextButton>
            </p>
          ) : null}
        </div>
      </section>
    </Unfold>
  );
}
