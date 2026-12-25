"use client";

import { ListChecks, MailOpen, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { SourceDialog } from "@/components/order/source-dialog";
import { announce, Button, Drawer, Kbd } from "@/components/ui";
import { useBench } from "@/components/workbench/bench";
import { useCommands, type Command } from "@/lib/commands";
import { plural } from "@/lib/format";
import { AcceptAllDialog } from "./accept-all-dialog";
import { Landing, Step } from "./frame";
import { Message } from "./message";
import { Outline } from "./outline";
import { QuestionView } from "./question-view";
import { nextOpen, unanswered, type RunGroup, type RunQuestion } from "./questions";
import { APPROVE, go, show, undoLast, useSession } from "./session";

function takeBack() {
  const said = undoLast();
  if (said) announce(`Taken back: ${said}`);
}

/** The questions, one at a time, with the message they are about beside them. */
export function DecideStep({ list, ready }: { list: RunQuestion[]; ready: number }) {
  const at = useSession((s) => s.at);
  const last = useSession((s) => s.answers.at(-1)?.said ?? null);
  const dialog = useBench((s) => s.dialog);
  const [accepting, setAccepting] = useState<RunGroup | null>(null);
  const [drawer, setDrawer] = useState<"outline" | "message" | null>(null);

  const current = list.find(({ id }) => id === at) ?? nextOpen(list, null);
  const left = unanswered(list).length;

  useCommands(
    useMemo((): Command[] => {
      const step = (by: 1 | -1) => () => {
        const i = current ? list.indexOf(current) : by === 1 ? -1 : list.length;
        const next = list[i + by];
        if (next) show(next.id);
      };
      const common = { group: "Morning run" };
      return [
        { ...common, id: "run.next", label: "Next question", keys: "j", also: ["arrowdown", "arrowright"], unlisted: true, run: step(1) },
        { ...common, id: "run.previous", label: "Question before", keys: "k", also: ["arrowup", "arrowleft"], unlisted: true, run: step(-1) },
        { ...common, id: "run.undo", label: "Take back the last answer", keys: "u", disabled: last ? undefined : "Nothing answered yet", run: takeBack },
        ...(current && !current.answer
          ? [{ ...common, id: "run.accept-group", label: "Accept our suggestion for the whole group", keys: "shift+a", run: () => setAccepting(current.group) }]
          : []),
        {
          ...common,
          id: "run.next-step",
          label: "Go to approval",
          // With questions open, Enter belongs to the question.
          keys: left === 0 && !current ? "enter" : "mod+enter",
          run: () => go(APPROVE),
        },
      ];
    }, [list, current, last, left]),
  );

  const outline = (
    <Outline
      list={list}
      current={current}
      onShow={(question) => {
        setDrawer(null);
        show(question.id);
      }}
      onAcceptAll={setAccepting}
    />
  );
  const message = current ? (
    <Message
      open={current.open}
      lineId={current.view?.line.id ?? null}
      onLine={(docId, lineId) => {
        const other = list.find(({ docId: doc, view }) => doc === docId && view?.line.id === lineId);
        if (other) show(other.id);
      }}
    />
  ) : null;

  return (
    <Step
      className="@container/decide overflow-hidden!"
      status={
        last ? (
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate">{last}</span>
            <Button variant="quiet" size="sm" icon={<Undo2 className="size-3.5" />} onClick={takeBack}>
              Take it back
              <Kbd keys="u" className="touch:hidden" />
            </Button>
          </p>
        ) : null
      }
      actions={
        <Button variant={left === 0 ? "primary" : "secondary"} onClick={() => go(APPROVE)}>
          {left === 0 || ready === 0 ? "Go to approval" : `Approve the ${ready} that ${ready === 1 ? "is" : "are"} ready`}
        </Button>
      }
    >
      <div className="grid h-full grid-cols-[17rem_minmax(20rem,27rem)_minmax(0,1fr)] @max-[72rem]/decide:grid-cols-[16rem_minmax(0,1fr)] @max-[72rem]/decide:grid-rows-[minmax(10rem,16rem)_minmax(0,1fr)] @max-[54rem]/decide:block @max-[54rem]/decide:overflow-y-auto">
        <div className="min-h-0 overflow-y-auto border-r border-line bg-desk @max-[72rem]/decide:row-span-2 @max-[54rem]/decide:hidden">
          {outline}
        </div>
        {current ? (
          <section
            aria-label="Their message"
            className="min-h-0 overflow-y-auto border-r border-line bg-desk px-5 pb-10 @max-[72rem]/decide:border-r-0 @max-[72rem]/decide:border-b @max-[54rem]/decide:hidden"
          >
            {message}
          </section>
        ) : null}
        <div className="min-h-0 overflow-y-auto px-8 pt-6 pb-12 @max-[72rem]/decide:col-start-2 @max-[54rem]/decide:overflow-visible max-sm:px-4">
          <div className="mb-5 hidden flex-wrap items-center gap-2 @max-[54rem]/decide:flex">
            <Button size="sm" icon={<ListChecks className="size-3.5" />} onClick={() => setDrawer("outline")}>
              {left === 0 ? "All answered" : `${left} left`}
            </Button>
            {current ? (
              <Button size="sm" icon={<MailOpen className="size-3.5" />} onClick={() => setDrawer("message")}>
                Show the message
              </Button>
            ) : null}
          </div>
          {current ? (
            <QuestionView key={current.id} question={current} />
          ) : (
            <div className="max-w-[46rem] pt-4">
              <Landing>{list.length === 0 ? "Nothing needs you" : "Everything is answered"}</Landing>
              <p className="mt-1.5 text-ink-2">
                {ready > 0
                  ? `${plural(ready, "order")} can go out now. Pick a question on the left to change its answer.`
                  : "Pick a question on the left to change its answer."}
              </p>
              <Button variant="primary" className="mt-6" onClick={() => go(APPROVE)}>
                Go to approval
                <Kbd keys="enter" onInk className="touch:hidden" />
              </Button>
            </div>
          )}
        </div>
      </div>
      <Drawer open={drawer === "outline"} onClose={() => setDrawer(null)} title="Questions">
        <div className="-mx-6 -mt-5 max-sm:-mx-5">{outline}</div>
      </Drawer>
      <Drawer open={drawer === "message"} onClose={() => setDrawer(null)} title="Their message">
        {message}
      </Drawer>
      <AcceptAllDialog group={accepting} list={list} onClose={() => setAccepting(null)} />
      {dialog?.kind === "source" && current?.view ? <SourceDialog view={current.view} order={current.open} /> : null}
    </Step>
  );
}
