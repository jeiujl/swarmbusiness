"use client";

import { useEffect, useState } from "react";
import { PhoneFrame } from "@/components/phone/phone-frame";
import { Thread } from "@/components/phone/thread";
import { Lamp } from "@/components/ui/lamp";
import type { PlaybackFrame } from "@/lib/engine";
import { plural } from "@/lib/format";
import type { Scenario, Shop, SimRun, ThreadMessage } from "@/lib/types";
import { useDemoNow } from "@/store";
import { getPlayheadMs, usePlayback, usePlaybackFrame } from "./playback";

/** How long "No answer" stays up before the phone goes back to its messages. */
const NO_ANSWER_SEC = 1.6;

/** Two seconds of ringing and four of quiet, which is what a caller hears in North America. */
const RING_CYCLE_SEC = 6;

type Screen = "quiet" | "calling" | "no_answer" | "texts";

function screenFor(frame: PlaybackFrame | null): Screen {
  if (!frame) return "quiet";
  if (frame.textBackSec === null) return "calling";
  return frame.phase === "texting" && frame.textBackSec < NO_ANSWER_SEC ? "no_answer" : "texts";
}

const SUBTITLE: Record<Screen, string> = {
  quiet: "No messages yet",
  calling: "Calling…",
  no_answer: "No answer",
  texts: "Text message",
};

const NO_MESSAGES: ThreadMessage[] = [];

export interface CallerPhoneProps {
  scenario: Scenario;
  shop: Shop;
  className?: string;
}

/** The other end of the line: a call nobody picks up, and the texts that come back. */
export function CallerPhone({ scenario, shop, className }: CallerPhoneProps) {
  const now = useDemoNow();
  const run = usePlayback((state) => state.run);
  const screen = usePlaybackFrame(screenFor);
  const messages = usePlaybackFrame((frame) => frame?.messages) ?? NO_MESSAGES;
  const typing = usePlaybackFrame((frame) => frame?.typing) ?? null;

  return (
    <PhoneFrame time={now} title={shop.name} subtitle={SUBTITLE[screen]} className={className}>
      {screen === "texts" ? (
        <Thread messages={messages} typing={typing} callerName={scenario.caller.firstName} />
      ) : (
        <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5">
          <div className="my-auto">
            {screen === "quiet" || !run ? (
              <Quiet scenario={scenario} shop={shop} />
            ) : (
              <Call run={run} answered={screen === "calling" ? null : false} />
            )}
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}

function Quiet({ scenario, shop }: Pick<CallerPhoneProps, "scenario" | "shop">) {
  const { firstName } = scenario.caller;
  return (
    <>
      <p className="font-display text-2xl font-bold">This is {firstName}’s phone</p>
      <p className="mt-2 text-md">{scenario.setup}</p>
      <p className="mt-3 text-muted">
        {firstName} is about to call {shop.shortName} and nobody will pick up. What comes back shows
        up here.
      </p>
    </>
  );
}

/** The call itself, from the first ring to giving up. */
function Call({ run, answered }: { run: SimRun; answered: null | false }) {
  const rang = useRingSeconds(run);
  const seconds = answered === null ? rang : run.call.durationSec;
  const rings = Math.ceil(run.call.durationSec / RING_CYCLE_SEC);
  const heard = Math.min(rings, Math.floor(seconds / RING_CYCLE_SEC) + 1);

  return (
    <div className="flex flex-col items-center text-center">
      <Lamp tone={answered === null ? "amber" : "red"} size="xl" live={answered === null} />
      <p aria-hidden="true" className="mt-5 font-mono text-3xl font-medium">
        0:{String(seconds).padStart(2, "0")}
      </p>
      <p aria-hidden="true" className="mt-4 flex gap-2">
        {Array.from({ length: rings }, (_, index) => (
          <Lamp key={index} tone={index < heard ? "amber" : "off"} size="sm" />
        ))}
      </p>
      <p className="mt-2.5 text-muted">
        {answered === null ? (
          <span aria-hidden="true">{plural(heard, "ring")}</span>
        ) : (
          `${plural(rings, "ring")} and nobody picked up`
        )}
      </p>
    </div>
  );
}

/** Seconds on the caller's screen. The wait is played faster than it was, so they run fast. */
function useRingSeconds(run: SimRun): number {
  const playing = usePlayback((state) => state.status === "playing");
  const drawnAt = usePlayback((state) => state.playheadMs);
  const [seconds, setSeconds] = useState(() => ringSeconds(run));

  useEffect(() => {
    let request = requestAnimationFrame(function next() {
      setSeconds(ringSeconds(run));
      if (playing) request = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(request);
  }, [run, playing, drawnAt]);

  return seconds;
}

function ringSeconds(run: SimRun): number {
  const { durationSec } = run.call;
  const missedMs = run.events.find(({ kind }) => kind === "missed")?.playAtMs ?? 1;
  return Math.min(durationSec, Math.floor((getPlayheadMs() / missedMs) * durationSec));
}
