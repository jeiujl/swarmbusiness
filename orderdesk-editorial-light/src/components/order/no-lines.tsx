"use client";

import clsx from "clsx";
import { EyeOff, Plus, Reply } from "lucide-react";
import { Button } from "@/components/ui";
import { startLine, writeBack } from "@/components/workbench/bench";
import { calledOffIn } from "@/lib/called-off";
import { allOf } from "@/lib/format";
import { useGoTo, useNeighbours } from "@/lib/inbox";
import { useDesk, type OpenOrder } from "@/lib/store";
import { SaidWords } from "./also-said";
import { GUTTER } from "./issue-frame";
import { setAsideWithUndo } from "./order-header";
import { remarkId } from "./remarks";

/** "see pic attached, need 2 of these" is a request. "are you open on Friday" is not. */
const WANTS_SOMETHING = /\b(need|quote|price|pics?|photos?|pictures?)\b/i;

/** Nothing in the message can be quoted. Says so, and offers what can be done about it. */
export function NoLines({ open }: { open: OpenOrder }) {
  const { doc, work } = open;
  const goTo = useGoTo();
  const { nextToDo } = useNeighbours(doc.id);
  const lines = doc.text.split("\n").filter((line) => line.trim() !== "").length;
  const off = calledOffIn(open);
  const ask = { label: off ? "Write back" : "Ask what they need", Icon: Reply, run: writeBack };
  const drop = { label: off ? "Set it aside" : "Not a request", Icon: EyeOff, run: () => setAsideWithUndo(doc.id) };
  const likelyFirst = off || WANTS_SOMETHING.test(doc.text) ? [ask, drop] : [drop, ask];

  return (
    <section className={clsx("py-10", GUTTER)}>
      <h3 className="text-heading font-semibold">
        {work.setAside ? "Set aside as not a request" : off ? "They call an order off" : "No parts in this message"}
      </h3>
      {off && !work.setAside ? (
        <p className="mt-2 max-w-[56ch] text-pretty">
          <SaidWords id={remarkId(off)}>{off.words}</SaidWords>
        </p>
      ) : null}
      <p className={clsx("max-w-[56ch] text-pretty text-ink-2", off && !work.setAside ? "mt-2" : "mt-1")}>
        {work.setAside
          ? "It is out of the queue. Put it back if there is something to quote after all."
          : off
            ? "There is nothing to quote in here. The order they mean came before this message, and it goes on until somebody stops it."
            : `We read ${lines === 1 ? "the one line" : allOf(lines, "lines")} of it and could not find a part they want to buy. If one is there, select its words in the message.`}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {work.setAside ? (
          <Button onClick={() => useDesk.getState().setAside([doc.id], false)}>Put it back</Button>
        ) : (
          likelyFirst.map(({ label, Icon, run }, i) => (
            <Button key={label} variant={i === 0 ? "primary" : undefined} icon={<Icon className="size-4" />} onClick={run}>
              {label}
            </Button>
          ))
        )}
        {work.setAside ? null : (
          <Button data-add-line="" icon={<Plus className="size-4" />} onClick={() => startLine()}>
            Add a line
          </Button>
        )}
        {nextToDo ? (
          <Button variant="quiet" onClick={() => goTo(nextToDo)}>
            Next request
          </Button>
        ) : null}
      </div>
    </section>
  );
}
