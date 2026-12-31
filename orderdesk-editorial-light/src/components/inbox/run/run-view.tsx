"use client";

import { LogOut } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { TaskWindow } from "@/components/shell/task";
import { EmptyState, LinkButton, Skeleton, toast } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { runIds, runHref } from "@/lib/inbox";
import { useOpenOrders } from "@/lib/reading";
import { useDesk, useMe, useQuotes } from "@/lib/store";
import { keepTyped, saveTyped } from "@/lib/typed";
import { ApproveStep } from "./approve-step";
import { DecideStep } from "./decide-step";
import { DoneStep } from "./done-step";
import { Elapsed } from "./elapsed";
import { goingOut, questionList, sortOut } from "./questions";
import { ReadStep } from "./read-step";
import { APPROVE, begin, DECIDE, DONE, go, pause, READ, STEPS, useSession, type Session } from "./session";

/**
 * A morning's requests in one go: read them all, settle what needs a person one
 * question at a time, approve what is ready, take the files.
 */
export function RunView() {
  const asked = useSearchParams().get("ids");
  const router = useRouter();
  const now = useNow();
  const { key, docIds, step, answers, quoteIds } = useSession();

  useEffect(() => {
    if (asked === null) {
      // The address names the requests, so a reload or the back button finds the same run.
      const ids = runIds(useDesk.getState());
      if (ids.length > 0) {
        router.replace(runHref(ids));
        return;
      }
    }
    begin(asked?.split(",").filter(Boolean) ?? []);
    return () => {
      keepTyped();
      pause();
    };
  }, [asked, router]);

  const leave = useCallback(() => {
    if (!saveTyped()) return;
    const { step: at, answers: given } = useSession.getState();
    router.push("/inbox");
    if (at === DONE || given.length === 0) return;
    toast({
      title: "You left the run",
      body: `${given.length === 1 ? "Your answer is" : `Your ${given.length} answers are`} kept on the orders.`,
      tone: "neutral",
      action: { label: "Carry on", run: () => router.push(runHref(asked?.split(",") ?? [])) },
    });
  }, [router, asked]);
  useCommands(
    useMemo(
      (): Command[] => [{ id: "run.leave", label: "Leave the run", group: "Morning run", icon: LogOut, run: leave }],
      [leave],
    ),
  );

  // Until begin has run, the session is that of the last run or of none.
  const started = now !== null && key === (asked ?? "");
  const nothing = started && docIds.length === 0 && quoteIds.length === 0;

  return (
    <TaskWindow
      title="Morning run"
      note={started && docIds.length > 0 ? plural(docIds.length, "request") : null}
      steps={STEPS}
      current={nothing ? READ : step === DONE ? STEPS.length : step}
      onGo={step === DONE ? undefined : (to) => saveTyped() && go(to)}
      aside={started && !nothing ? <Elapsed className="max-sm:hidden" /> : null}
      leave={step === DONE ? "Close" : "Leave"}
      onLeave={leave}
    >
      {nothing ? (
        <NothingToRun asked={asked !== null} />
      ) : started ? (
        <Steps docIds={docIds} step={step} answers={answers} />
      ) : (
        <Opening />
      )}
    </TaskWindow>
  );
}

function Steps({ docIds, step, answers }: Pick<Session, "docIds" | "step" | "answers">) {
  const me = useMe();
  const opens = useOpenOrders(docIds);
  const orders = useMemo(() => opens.filter((open) => open !== null), [opens]);
  const list = useMemo(() => questionList(orders, answers, me), [orders, answers, me]);
  const sorted = useMemo(() => sortOut(orders), [orders]);
  const ticks = useSession((s) => s.ticks);
  const quotes = useQuotes();
  const going = useMemo(() => goingOut(sorted.ready, ticks, list, quotes), [sorted, ticks, list, quotes]);
  switch (step) {
    case DECIDE:
      return <DecideStep list={list} ready={going.length} />;
    case APPROVE:
      return <ApproveStep list={list} sorted={sorted} going={going} />;
    case DONE:
      return <DoneStep list={list} sorted={sorted} />;
    default:
      return <ReadStep docIds={docIds} opens={opens} list={list} />;
  }
}

const Centre = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto w-full max-w-[64rem] px-6 pt-10 max-sm:px-4 max-sm:pt-6">{children}</div>
);

function NothingToRun({ asked }: { asked: boolean }) {
  return (
    <Centre>
      <EmptyState
        title={asked ? "Nothing left to do in these requests" : "Nothing new to run"}
        className="px-0!"
        action={<LinkButton href="/inbox">Back to the inbox</LinkButton>}
      >
        {asked
          ? "They are approved or set aside already."
          : "Everything in your inbox is approved, set aside or waiting on a manager. New requests come in there."}
      </EmptyState>
    </Centre>
  );
}

/** What the server sends: the first step at the size it will have. */
export const RunLoading = () => (
  <TaskWindow title="Morning run" steps={STEPS} current={READ} leave="Leave" onLeave={() => {}}>
    <Opening />
  </TaskWindow>
);

/** The first moment in the browser. */
const Opening = () => (
  <Centre>
    <div aria-hidden="true">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 divide-y divide-line border-y border-line">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex h-12 items-center gap-6">
            <Skeleton className="size-4" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  </Centre>
);
