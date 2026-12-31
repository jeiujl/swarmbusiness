"use client";

import clsx from "clsx";
import { ListChecks, MailOpen, Undo2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { linesOf } from "@/components/order/line-view";
import { ReplyDialog } from "@/components/order/reply-dialog";
import { SourceDialog } from "@/components/order/source-dialog";
import { Landing, Step } from "@/components/shell/task";
import { announce, Button, Drawer, Kbd, KeyHint } from "@/components/ui";
import { useBench } from "@/components/workbench/bench";
import { useCommands, type Command } from "@/lib/commands";
import { plural } from "@/lib/format";
import { useDesk, useMe, useQuotes } from "@/lib/store";
import { saveTyped } from "@/lib/typed";
import { AcceptAllDialog } from "./accept-all-dialog";
import { Message } from "./message";
import { Outline } from "./outline";
import { QuestionView } from "./question-view";
import { acceptableGroups, nextOpen, unanswered, type RunGroup, type RunQuestion } from "./questions";
import { APPROVE, go, lastSaid, show, undoLast, useSession } from "./session";

function takeBack() {
  const said = undoLast();
  if (said) announce(`Taken back: ${said}`);
}

const toApproval = () => {
  if (saveTyped()) go(APPROVE);
};

const KEYS = [
  ["enter", "our suggestion"],
  ["j", "next question"],
  ["shift+a", "the whole group"],
];

/** The keys that make this quick, until the first answer takes their place. */
const Keys = ({ group }: { group: boolean }) => (
  <p aria-hidden="true" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-small touch:hidden">
    {(group ? KEYS : KEYS.slice(0, 2)).map(([keys, does]) => (
      <span key={keys} className="flex items-center gap-1.5">
        <Kbd keys={keys} /> {does}
      </span>
    ))}
  </p>
);

/** The questions, one at a time, with the message they are about beside them. */
export function DecideStep({ list, ready }: { list: RunQuestion[]; ready: number }) {
  const at = useSession((s) => s.at);
  const last = useSession(lastSaid);
  const dialog = useBench((s) => s.dialog);
  const [accepting, setAccepting] = useState<RunGroup | null>(null);
  const [drawer, setDrawer] = useState<"outline" | "message" | null>(null);

  const me = useMe();
  const quotes = useQuotes();
  const acceptable = useMemo(() => acceptableGroups(list, me, quotes), [list, me, quotes]);

  const current = list.find(({ id }) => id === at) ?? nextOpen(list, null);
  const left = unanswered(list).length;

  useCommands(
    useMemo((): Command[] => {
      const step = (by: 1 | -1) => () => {
        const i = current ? list.indexOf(current) : by === 1 ? -1 : list.length;
        const next = list[i + by];
        if (next && saveTyped()) show(next.id);
      };
      const common = { group: "Morning run" };
      return [
        { ...common, id: "run.next", label: "Next question", keys: "j", also: ["arrowdown", "arrowright"], unlisted: true, run: step(1) },
        { ...common, id: "run.previous", label: "Question before", keys: "k", also: ["arrowup", "arrowleft"], unlisted: true, run: step(-1) },
        { ...common, id: "run.undo", label: "Take back the last answer", keys: "u", disabled: last ? undefined : "Nothing answered yet", run: takeBack },
        ...(current && acceptable.includes(current.group)
          ? [{ ...common, id: "run.accept-group", label: "Accept our suggestion for the whole group", keys: "shift+a", run: () => setAccepting(current.group) }]
          : []),
        {
          ...common,
          id: "run.next-step",
          label: "Go to approval",
          // With questions open, Enter belongs to the question.
          keys: left === 0 && !current ? "enter" : "mod+enter",
          run: toApproval,
        },
      ];
    }, [list, current, acceptable, last, left]),
  );

  // The line in question is lit in the message, wherever the message is shown.
  const setActiveLine = useDesk((s) => s.setActiveLine);
  const lineId = current?.view?.line.id ?? null;
  useEffect(() => setActiveLine(lineId), [current?.docId, lineId, setActiveLine]);
  useEffect(() => () => setActiveLine(null), [setActiveLine]);

  const outline = (
    <Outline
      list={list}
      current={current}
      acceptable={acceptable}
      onShow={(question) => {
        setDrawer(null);
        if (saveTyped()) show(question.id);
      }}
      onAcceptAll={setAccepting}
    />
  );
  const message = current ? (
    <Message
      open={current.open}
      lineId={lineId}
      onLine={(docId, lineId) => {
        const other = list.find(
          ({ docId: doc, view, taken }) => doc === docId && (view?.line.id === lineId || taken?.lineIds.includes(lineId)),
        );
        if (other && saveTyped()) show(other.id);
      }}
    />
  ) : null;

  return (
    <Step
      className="@container/decide overflow-hidden!"
      status={
        last ? (
          <p className="flex min-w-0 items-center gap-2">
            <span title={last} className="truncate">
              {last}
            </span>
            <Button variant="quiet" size="sm" icon={<Undo2 className="size-3.5" />} onClick={takeBack}>
              Take it back
              <KeyHint keys="u" />
            </Button>
          </p>
        ) : current ? (
          <Keys group={acceptable.includes(current.group)} />
        ) : null
      }
      actions={
        <Button variant={left === 0 ? "primary" : "secondary"} onClick={toApproval}>
          {left === 0 || ready === 0 ? "Go to approval" : `Approve the ${ready} that ${ready === 1 ? "is" : "are"} ready`}
          {left === 0 && !current ? <KeyHint keys="enter" onInk /> : null}
        </Button>
      }
    >
      <div className="grid h-full grid-cols-[16rem_minmax(20rem,28rem)_minmax(0,1fr)] @max-[72rem]/decide:grid-cols-[minmax(18rem,24rem)_minmax(0,1fr)] @max-[54rem]/decide:block @max-[54rem]/decide:overflow-y-auto">
        <div className="min-h-0 overflow-y-auto border-r border-line bg-desk @max-[72rem]/decide:hidden">{outline}</div>
        {current ? (
          <section
            aria-label="Their message"
            className="min-h-0 overflow-y-auto border-r border-line bg-desk px-5 pb-10 @max-[54rem]/decide:hidden"
          >
            {message}
          </section>
        ) : null}
        <div
          className={clsx(
            "min-h-0 overflow-y-auto px-8 pt-6 pb-12 @max-[54rem]/decide:overflow-visible max-sm:px-4",
            !current && "col-span-2",
          )}
        >
          <div className="mb-5 hidden flex-wrap items-center gap-2 @max-[72rem]/decide:flex">
            <Button size="sm" icon={<ListChecks className="size-3.5" />} onClick={() => setDrawer("outline")}>
              {left === 0 ? "See the answers" : `${left} left`}
            </Button>
            {current ? (
              <Button
                size="sm"
                icon={<MailOpen className="size-3.5" />}
                onClick={() => setDrawer("message")}
                className="hidden! @max-[54rem]/decide:inline-flex!"
              >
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
                  ? `${plural(ready, "order")} can go out now. Pick any question to change its answer.`
                  : "Pick any question to change its answer."}
              </p>
            </div>
          )}
        </div>
      </div>
      <Drawer open={drawer === "outline"} onClose={() => setDrawer(null)} title="Questions">
        <div className="-m-6 bg-paper max-sm:-m-5">{outline}</div>
      </Drawer>
      <Drawer open={drawer === "message"} onClose={() => setDrawer(null)} title="Their message">
        <div className="-m-6 min-h-[calc(100%+3rem)] bg-desk p-6 pt-0 max-sm:-m-5 max-sm:p-5 max-sm:pt-0">{message}</div>
      </Drawer>
      <AcceptAllDialog group={accepting} list={list} onClose={() => setAccepting(null)} />
      {dialog?.kind === "source" && current?.view ? <SourceDialog view={current.view} order={current.open} /> : null}
      {dialog?.kind === "reply" && current ? <ReplyDialog open={current.open} lines={linesOf(current.open)} /> : null}
    </Step>
  );
}
