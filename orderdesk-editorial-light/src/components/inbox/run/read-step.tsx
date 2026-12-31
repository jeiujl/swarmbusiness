"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import { useMemo } from "react";
import { Landing, Step } from "@/components/shell/task";
import { Button, KeyHint, Progress, Quoted, Skeleton } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { count, decimal, plural } from "@/lib/format";
import { accountName } from "@/lib/inbox-filters";
import { docOf, useDesk, type OpenOrder } from "@/lib/store";
import { CHANNEL_ICON, Unread } from "../words";
import { unanswered, type RunKind, type RunQuestion } from "./questions";
import { APPROVE, DECIDE, go } from "./session";

/** Rows land one after the other, so the eye can follow; the reading itself was done long before. */
const landing = (i: number) => ({ animationDelay: `${Math.min(i, 24) * 40}ms` });

const FOUND: { kinds: RunKind[]; words: string }[] = [
  { kinds: ["taken-back"], words: "taken back" },
  { kinds: ["match", "unsaid", "earlier", "unread", "quantity"], words: "to check" },
  { kinds: ["stock"], words: "short" },
  { kinds: ["price", "allow"], words: "under the floor" },
  { kinds: ["no-match"], words: "not in our catalog" },
];

/** Milliseconds down to a tenth. Under that, a clock in a browser cannot tell. */
const took = (ms: number) => (ms < 0.1 ? "under 0.1 ms" : `${decimal(ms)} ms`);

const linesIn = ({ result: { lines } }: OpenOrder) => (lines.length > 0 ? plural(lines.length, "line") : null);

/** What came out of one request: "2 to check, 1 short". */
function resultOf(open: OpenOrder, questions: RunQuestion[]): { words: string; settled: boolean } {
  if (open.result.lines.length === 0) return { words: "No parts in it", settled: false };
  if (open.readiness.kind === "waiting" && questions.length === 0) return { words: "Waiting on a manager", settled: false };
  if (questions.length === 0) return { words: "Everything settled", settled: true };
  const found = FOUND.flatMap(({ kinds, words }) => {
    const n = questions.filter(({ kind }) => kinds.includes(kind)).length;
    return n > 0 ? [`${n} ${words}`] : [];
  });
  return { words: found.join(", "), settled: false };
}

/** Prices the reps wait for are in a manager's run as well, which makes it longer than what the inbox has to do. */
function askedOfMe(left: RunQuestion[]): string {
  const asks = left.filter(({ kind }) => kind === "allow").length;
  if (asks === 0) return "";
  if (left.length === 1) return " It is a price a rep asked you to allow.";
  return ` ${count(asks)} of the ${count(left.length)} ${asks === 1 ? "is a price" : "are prices"} the reps asked you to allow.`;
}

/** What the reading came to, one line a request. */
export function ReadStep({
  docIds,
  opens,
  list,
}: {
  docIds: string[];
  opens: (OpenOrder | null)[];
  list: RunQuestion[];
}) {
  const docs = useDesk((s) => s.docs);
  const read = opens.filter((open) => open !== null);
  const reading = read.length < docIds.length;
  const lines = read.reduce((sum, open) => sum + open.result.lines.length, 0);
  const ms = read.reduce((sum, open) => sum + open.result.ms, 0);
  const left = unanswered(list);
  // A manager who reads this is the one they wait for, and finds them among the questions.
  const asked = new Set(left.filter(({ kind }) => kind === "allow").map(({ docId }) => docId));
  const waiting = read.filter(({ doc, readiness }) => readiness.kind === "waiting" && !asked.has(doc.id)).length;
  const rest =
    waiting === 0
      ? "the rest is settled"
      : `${waiting === 1 ? "one order waits" : `${count(waiting)} orders wait`} on a manager, and the rest is settled`;

  const next = left.length > 0 ? DECIDE : APPROVE;
  const label = left.length > 0 ? `Answer ${plural(left.length, "question")}` : "Go to approval";
  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "run.next-step",
          label,
          group: "Morning run",
          keys: "enter",
          disabled: reading ? "Still reading" : undefined,
          run: () => go(next),
        },
      ],
      [label, next, reading],
    ),
  );

  return (
    <Step
      actions={
        <Button variant="primary" disabled={reading} onClick={() => go(next)}>
          {label}
          <KeyHint keys="enter" onInk />
        </Button>
      }
    >
      <div className="@container mx-auto w-full max-w-[64rem] px-6 pt-10 pb-12 max-sm:px-4 max-sm:pt-6">
        <Landing>
          {reading
            ? `Reading ${plural(docIds.length, "request")}`
            : `${plural(docIds.length, "request")} read in ${count(Math.max(1, ms))} ms`}
        </Landing>
        <p className="mt-1.5 max-w-[68ch] text-pretty text-ink-2">
          {reading ? (
            <Unread>45 lines found. 19 things need a person, one order waits on a manager, and the rest is settled.</Unread>
          ) : left.length === 0 ? (
            `${plural(lines, "line")} found, and nothing in them needs you.`
          ) : (
            `${plural(lines, "line")} found. ${left.length === 1 ? "One thing needs" : `${count(left.length)} things need`} a person${waiting === 0 ? " and" : ","} ${rest}.${askedOfMe(left)}`
          )}
        </p>
        {/* On the line above the list, where it takes no room and leaves none behind. */}
        <div className="relative mt-8 border-t border-line">
          {reading ? (
            <Progress label="Requests read" value={read.length} max={docIds.length} className="absolute inset-x-0 -top-0.5" />
          ) : null}
        </div>
        <ul aria-label="Requests in this run">
          {docIds.map((id, i) => {
            const open = opens[i];
            const doc = open?.doc ?? docOf({ docs }, id);
            const Channel = doc ? CHANNEL_ICON[doc.channel] : null;
            const result = open ? resultOf(open, left.filter(({ docId }) => docId === id)) : null;
            return (
              <li
                key={id}
                style={open ? landing(i) : undefined}
                className={clsx(
                  "grid min-h-12 items-center gap-x-4 gap-y-0.5 border-b border-line py-2",
                  "grid-cols-[1rem_minmax(0,1fr)_5rem_minmax(0,17rem)_6rem]",
                  "@max-[46rem]:grid-cols-[1rem_minmax(0,1fr)_auto]",
                  "@max-[30rem]:min-h-19",
                  open && "animate-settle",
                )}
              >
                {Channel ? <Channel aria-hidden="true" className="size-4 text-ink-3" /> : <span />}
                <p title={doc?.title} className="truncate @max-[30rem]:line-clamp-2 @max-[30rem]:whitespace-normal">
                  <span className="mr-1.5 font-medium">{open ? accountName({ doc: open.doc, open }) : (doc?.from?.name ?? "")}</span>{" "}
                  <Quoted>{doc?.title}</Quoted>
                </p>
                <p className="text-right whitespace-nowrap text-ink-2">
                  {open ? linesIn(open) : <Skeleton className="ml-auto h-4 w-12" />}
                </p>
                <p className="flex items-center gap-1.5 @max-[46rem]:col-start-2">
                  {result ? (
                    <>
                      {result.settled ? <Check aria-hidden="true" className="size-4 shrink-0 text-good" /> : null}
                      <span className={clsx("truncate", result.settled && "text-ink-2")}>{result.words}</span>
                    </>
                  ) : (
                    <Skeleton className="h-4 w-28" />
                  )}
                </p>
                <p className="text-right text-small whitespace-nowrap text-ink-3">
                  {open ? took(open.result.ms) : null}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </Step>
  );
}
