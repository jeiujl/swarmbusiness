"use client";

import { ChevronRight, MousePointer2, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { Button, EmptyState, Toaster, TooltipProvider } from "@/components/ui";
import { VERTICALS } from "@/lib/data";
import { fill, tokensFor } from "@/lib/fill";
import type { Track } from "@/lib/present";
import { type HeardPitch, type RemotePitch, useRemotePitch } from "@/lib/present/notes-remote";
import { currentLine } from "@/lib/present/pacing";
import { numbersBeat, trackFor, withWords } from "@/lib/present/track";
import { beatStart } from "@/lib/present/track-time";
import { usePosition } from "@/lib/present/use-position";
import { cn } from "@/lib/utils";
import { copyDemoLink, copyLinkLabel } from "./copy-link";
import { PitchRuler, PitchTimer } from "./pitch-progress";
import { PlaceMark, SpokenWords } from "./spoken-words";
import { Transport } from "./transport";
import { usePitchKeys } from "./use-pitch-keys";

/**
 * The words in a window of their own, for a second screen. It never touches the saved
 * workspace: everything it shows comes from the main window, and so does the clock.
 */
export function NotesView() {
  const remote = useRemotePitch();
  const { connection, pitch, send } = remote;
  usePitchKeys({
    space: () => send("play-pause"),
    arrowright: () => send("next"),
    arrowleft: () => send("previous"),
    pagedown: () => send("next"),
    pageup: () => send("previous"),
    m: () => send("run"),
    r: () => send("restart"),
  });
  return (
    <TooltipProvider delayDuration={400}>
      <main id="main" className="mx-auto max-w-3xl px-6 py-5">
        <h1 className="sr-only">Presenter notes</h1>
        <p role="status" className="sr-only">
          {connection === "lost" && "The main window was closed"}
        </p>
        {connection === "lost" && pitch && <MainWindowClosed />}
        {pitch && <Notes pitch={pitch} remote={remote} />}
        {connection === "lost" && !pitch && (
          <EmptyState
            className="min-h-[70dvh] justify-center"
            title="No pitch to follow yet"
            body="Your words show up here as soon as you press Present in the main window."
            action={<OpenMainWindow variant="primary" />}
          />
        )}
      </main>
      <Toaster />
    </TooltipProvider>
  );
}

function OpenMainWindow({ variant }: { variant?: "primary" }) {
  return (
    <Button asChild variant={variant}>
      <a href="/present" target="_blank" rel="noopener">
        Open PulseDesk
      </a>
    </Button>
  );
}

function MainWindowClosed() {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line-strong p-3">
      <p className="text-base">The main window was closed. Your words stay here.</p>
      <OpenMainWindow variant="primary" />
    </div>
  );
}

function Notes({ pitch, remote }: { pitch: HeardPitch; remote: RemotePitch }) {
  const { send, goTo, connection } = remote;
  const vertical = VERTICALS[pitch.verticalId];
  const tokens = tokensFor(vertical, pitch.prospect);
  const say = (text: string) => fill(text, tokens);
  const track = withWords(trackFor(pitch.trackId, vertical), say);
  const { scripts } = vertical;
  const isCutOff = connection === "lost";

  const pushBack = (
    <Section key="push-back" title="If they push back">
      {scripts.objections.map(({ id, says, reply, ask }) => (
        <Fold key={id} group="objection" title={say(says)}>
          <p>{say(reply)}</p>
          <p className="mt-2 font-medium text-ink">{say(ask)}</p>
        </Fold>
      ))}
    </Section>
  );
  const notReached = (
    <Section key="not-reached" title="If you don't reach the owner">
      <Fold title="Somebody else answers">{say(scripts.gatekeeper)}</Fold>
      <Fold title="Voicemail">{say(scripts.voicemail)}</Fold>
    </Section>
  );

  return (
    <div className="grid gap-6">
      {pitch.presenting ? (
        <>
          <div className="flex items-end gap-5">
            <PitchRuler track={track} clock={pitch} onPick={goTo} className="min-w-0 flex-1" />
            <PitchTimer track={track} clock={pitch} className="text-xl leading-none" />
          </div>
          <Words track={track} pitch={pitch} goTo={goTo} />
          <fieldset disabled={isCutOff} className="flex items-center gap-2">
            <Transport
              phase={pitch.phase}
              className="min-w-0 flex-1"
              onPlayPause={() => send("play-pause")}
              onRestart={() => send("restart")}
              onPrevious={() => send("previous")}
              onNext={() => send("next")}
            />
            <Button
              variant="ghost"
              icon={RotateCcw}
              hotkey="r"
              className={cn(
                "px-2",
                (pitch.phase === "ready" || pitch.phase === "finished") && "invisible",
              )}
              onClick={() => send("restart")}
            >
              <span className="sr-only">Start again</span>
            </Button>
          </fieldset>
        </>
      ) : (
        !isCutOff && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-base text-ink-2">
              Not presenting. Your words show up here when you do.
            </p>
            <Button variant="primary" onClick={() => send("start")}>
              Present
            </Button>
          </div>
        )
      )}
      {/* Before the pitch the question is whether the owner picks up at all. */}
      {pitch.presenting ? [pushBack, notReached] : [notReached, pushBack]}
    </div>
  );
}

/** All the beats share one cell, so the buttons below stay where the hand expects them. */
function Words({
  track,
  pitch,
  goTo,
}: {
  track: Track;
  pitch: HeardPitch;
  goTo: (beatIndex: number) => void;
}) {
  const position = usePosition(pitch);
  const finished = pitch.phase === "finished";
  return (
    <div className="grid grid-cols-1">
      {track.beats.map((beat, i) => {
        const isNow = !finished && i === pitch.beatIndex;
        const offset = position - beatStart(track.beats, i);
        const current = isNow ? currentLine(beat, offset, pitch.run) : 0;
        return (
          <section
            key={beat.key}
            aria-label={beat.title}
            className={cn("col-start-1 row-start-1", !isNow && "invisible")}
          >
            <h2
              className={cn(
                "relative pl-3.5 text-base font-medium text-ink-2",
                current === null && "text-ink",
              )}
            >
              {current === null && <PlaceMark />}
              {current === null ? "Say nothing until it is done" : beat.title}
            </h2>
            <SpokenWords
              beat={beat}
              current={current}
              className="mt-2 grid gap-1.5 text-2xl"
              {...(isNow && { "data-testid": "presenter-say" })}
            />
            <div className="mt-4 grid gap-1.5 pl-3.5 text-base text-ink-2">
              {pitch.phase === "ready" ? (
                <p>Share only the PulseDesk window, not your whole screen.</p>
              ) : (
                <p className="flex gap-2">
                  <MousePointer2
                    aria-label="On screen:"
                    className="mt-1 size-3.5 shrink-0"
                    strokeWidth={1.75}
                  />
                  {beat.cue}
                </p>
              )}
              <p className="text-ink-3">
                Next: {track.beats[i + 1]?.title ?? "your closing question"}
              </p>
            </div>
          </section>
        );
      })}
      {finished && (
        <section
          aria-label="Closing question"
          className="col-start-1 row-start-1 grid content-start gap-5"
        >
          <div>
            <h2 className="text-base font-medium text-ink-2">Ask this, then wait for the answer</h2>
            <p data-testid="presenter-say" className="mt-2 text-2xl font-medium text-pretty">
              {track.beats.at(-1)?.say.at(-1)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => goTo(numbersBeat(track))}>Use their numbers</Button>
            <Button onClick={() => void copyDemoLink(pitch.verticalId, pitch.prospect)}>
              {copyLinkLabel(pitch.prospect.business)}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-1 text-base font-medium">{title}</h2>
      <div className="divide-y border-y">{children}</div>
    </section>
  );
}

/** Folds sharing a `group` close each other, so the one being read is always near the top. */
function Fold({
  title,
  group,
  children,
}: {
  title: string;
  group?: string;
  children: ReactNode;
}) {
  return (
    <details name={group} className="group">
      <summary className="flex cursor-pointer list-none items-start gap-2 rounded-xs py-2.5 text-base text-ink-2 group-open:text-ink hover:text-ink [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="mt-0.75 size-4 shrink-0 text-ink-3 group-open:rotate-90"
          strokeWidth={1.75}
        />
        {title}
      </summary>
      <div className="pr-2 pb-4 pl-6 text-lg text-pretty text-ink-2">{children}</div>
    </details>
  );
}
