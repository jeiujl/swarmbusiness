"use client";

import clsx from "clsx";
import { Ban, CircleCheck } from "lucide-react";
import { useState } from "react";
import type { ApiCall } from "@/components/connections/calls";
import { AnswerPane, milliseconds } from "@/components/connections/console-answer";
import { RequestPane } from "@/components/connections/console-request";
import { showCall, useConsole, WALK, walkTime, type Outcome } from "@/components/connections/console-state";
import { canTry, findCalls } from "@/components/connections/find-calls";
import { Button, Notice, Popover, SearchList, Spinner } from "@/components/ui";
import { useServerLink } from "@/lib/api-client";
import type { ServerStatus } from "@/server/api/schemas";
import type { PROBLEMS } from "@/server/http/problem";

/** Real calls to this server: one order from the email to the ERP file, and every other call there is. */

function Last({ outcome, running }: { outcome: Outcome | undefined; running: boolean }) {
  if (running) {
    return (
      <>
        <Spinner className="size-3.5" />
        Running
      </>
    );
  }
  if (!outcome) return "Not sent yet";
  if (outcome.kind === "nothing") {
    return (
      <span className="flex items-center gap-1 text-stop">
        <Ban aria-hidden="true" className="size-3.5" />
        No answer
      </span>
    );
  }
  const { status, ms } = outcome.answer;
  const well = status < 400;
  const Icon = well ? CircleCheck : Ban;
  return (
    <span className={clsx("flex items-center gap-1", well ? "text-good" : "text-stop")}>
      <Icon aria-hidden="true" className="size-3.5" />
      {status} in {milliseconds(ms)}
    </span>
  );
}

/** The six calls an order takes, in order, each with how it last went. */
function Path() {
  const { callId, outcomes, running } = useConsole();
  return (
    <ol
      aria-label="One order, in six calls"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-t-panel bg-line @2xl:grid-cols-3 @5xl:grid-cols-6"
    >
      {WALK.map(({ id, label }, i) => {
        const on = id === callId;
        return (
          <li key={id} className="flex">
            <button
              type="button"
              aria-current={on ? "step" : undefined}
              onClick={() => showCall(id)}
              className={clsx(
                "relative flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left transition-colors",
                "focus-visible:-outline-offset-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5",
                on ? "bg-paper after:bg-ink" : "bg-paper hover:bg-desk",
              )}
            >
              <span className={clsx("text-body font-medium", on ? "text-ink" : "text-ink-2")}>
                {i + 1}. {label}
              </span>
              <span className="flex items-center gap-1 text-small text-ink-3">
                <Last outcome={outcomes[id]} running={running === id} />
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function OtherCall({ calls, current }: { calls: ApiCall[]; current: string }) {
  return (
    <Popover label="Choose a call" trigger="Another call" size="sm" align="end" panelClassName="w-[30rem]">
      {(close) => <CallPicker calls={calls} current={current} onPick={close} />}
    </Popover>
  );
}

function CallPicker({ calls, current, onPick }: { calls: ApiCall[]; current: string; onPick: () => void }) {
  const [query, setQuery] = useState("");
  return (
    <SearchList
      label="Find a call"
      query={query}
      onQuery={setQuery}
      items={findCalls(calls, query)}
      itemKey={(call) => call.id}
      isCurrent={(call) => call.id === current}
      empty="No call has these words. Try quote, items or key."
      onPick={(call) => {
        showCall(call.id);
        onPick();
      }}
    >
      {({ method, path, summary }) => (
        <>
          <span className="block text-body">{summary}</span>
          <span className="block font-mono text-micro break-all text-ink-2">
            {method} {path}
          </span>
        </>
      )}
    </SearchList>
  );
}

/** What sending does on this server. Always a line, so that nothing moves when it changes. */
function Caution({ mode }: { mode: ServerStatus["mode"] | undefined }) {
  const { key, problem } = useServerLink();
  if (mode === "live") {
    return (
      <Notice tone="check" title="This server is live" className="mb-4">
        {key ? "Calls that change something change your real data." : "Save a key above first. Most calls need one."}
      </Notice>
    );
  }
  if (!mode) return null;
  const words = !key
    ? "There is no key yet. The first call gets a sandbox key by itself."
    : problem
      ? "Your sandbox key no longer works. The first call gets a new one by itself."
      : "Whatever you send changes your own copy of the demo and nothing else.";
  return <p className="mb-4 text-body text-ink-2">{words}</p>;
}

export function Console({
  calls,
  problems,
  mode,
}: {
  calls: ApiCall[];
  problems: typeof PROBLEMS;
  mode: ServerStatus["mode"] | undefined;
}) {
  const callId = useConsole((s) => s.callId);
  const steady = useConsole((s) => s.steady);
  const call = calls.find(({ id }) => id === callId)!;
  return (
    <>
      <Caution mode={mode} />
      <div className="@container rounded-panel border border-line bg-paper">
        <Path />
        <div className="border-t border-line @4xl:grid @4xl:h-[38rem] @4xl:grid-cols-2 @4xl:grid-rows-[minmax(0,1fr)]">
          <RequestPane
            call={call}
            picker={<OtherCall calls={calls.filter(canTry)} current={callId} />}
            className={clsx(
              "@container @4xl:min-h-0 @4xl:border-r @4xl:border-line",
              steady && "min-h-[44rem] @md:min-h-[40rem] @2xl:min-h-[39rem]",
            )}
          />
          <AnswerPane call={call} problems={problems} className="border-t border-line @4xl:border-t-0" />
        </div>
      </div>
    </>
  );
}

/** Runs the whole path, and says how long it took. */
export function WalkButton({ disabled, onRun }: { disabled: boolean; onRun: () => void }) {
  const time = useConsole((s) => walkTime(s.outcomes));
  const walking = useConsole((s) => s.walking);
  return (
    // On a line of its own until both fit beside the heading, so that the button never moves.
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 min-[1360px]:w-auto min-[1360px]:flex-row-reverse">
      <Button busy={walking} disabled={disabled && !walking} onClick={onRun}>
        Run all six
      </Button>
      <p role="status" className="min-h-5 text-body text-ink-2 max-sm:basis-full">
        {time !== null && !walking ? `All six went well, in ${milliseconds(time)} together.` : null}
      </p>
    </div>
  );
}
