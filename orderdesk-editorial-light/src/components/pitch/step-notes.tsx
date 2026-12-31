"use client";

import { FileText, Link2, LoaderCircle, MousePointerClick } from "lucide-react";
import { useState } from "react";
import { Button, Notice, toast } from "@/components/ui";
import { linkCopied, type AppLink } from "@/lib/app-link";
import { copyText } from "@/lib/download";
import type { GapId } from "@/lib/pitch";
import type { Act, Board } from "@/lib/pitch-board";
import { focusField, GapField } from "./gap-field";
import { Objections, Sources } from "./objections";
import { StepList } from "./run-sheet";
import { Speech } from "./speech";

/** Stands beside the step's number, in one word that fits on one line with it, so the script stays put when it comes and goes. Most pages are there before it shows. */
const Opening = () => (
  <span className="flex shrink-0 animate-settle items-center gap-1.5 text-small whitespace-nowrap text-ink-2 [animation-delay:700ms]">
    <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
    Opening
  </span>
);

/** Says so when the app does not stand where the script thinks it does, and what to do about it. */
function Standing({ status, help, act }: Pick<Board, "status" | "help"> & { act: (act: Act) => void }) {
  if (status === "there" || status === "moving") return null;
  const away = status === "away";
  return (
    <Notice
      live
      tone={away ? "neutral" : "check"}
      className="mb-4"
      title={away ? "The app is on another page" : "There is nothing to point at"}
      action={
        <Button size="sm" onClick={() => act({ do: "again" })}>
          {away ? "Take me back" : "Try again"}
        </Button>
      }
    >
      {away ? "Look around as long as you like. The script waits here." : help}
    </Notice>
  );
}

/** What goes home with them. */
function HandOver({ link, act }: { link: AppLink; act: (act: Act) => void }) {
  const copy = async () => {
    const copied = await copyText(link.href);
    toast(
      copied
        ? linkCopied(link, "It opens the calculator with their numbers filled in.")
        : { tone: "check", title: "The link was not copied", body: "Use Copy link on the ROI page instead." },
    );
  };
  return (
    <div>
      <h4 className="text-small font-medium text-ink-2">Leave it with them</h4>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" icon={<FileText className="size-3.5" />} onClick={() => act({ do: "save" })}>
          Business case PDF
        </Button>
        <Button size="sm" icon={<Link2 className="size-3.5" />} onClick={copy}>
          Copy link to their numbers
        </Button>
      </div>
    </div>
  );
}

/** One step of the show: what to say, what to do, and what may come back. */
export function StepNotes({ board, act }: { board: Board; act: (act: Act) => void }) {
  const { steps, at, say, cue, filled, sources } = board;
  // Blanks opened from the script, beside the ones this step asks for anyway.
  const [opened, setOpened] = useState<GapId[]>([]);
  const fields = [...board.asks, ...opened.filter((id) => !board.asks.includes(id))];
  const onGap = (id: GapId) => {
    if (!focusField(id)) setOpened([...opened, id]);
  };

  return (
    <div className="gap-x-8 md:max-lg:grid md:max-lg:grid-cols-2">
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-3">
          <StepList steps={steps} at={at} onGo={(id) => act({ do: "go", id })} />
          {board.status === "moving" ? <Opening /> : null}
        </div>
        <h3 className="mt-0.5 mb-3 text-heading font-semibold text-balance">{steps[at].title}</h3>
        <Standing status={board.status} help={board.help} act={act} />
        <div className="flex flex-col gap-3 text-lead text-pretty">
          {say.map((words, i) => (
            <p key={i}>
              <Speech words={words} filled={filled} onGap={onGap} />
            </p>
          ))}
        </div>
        <Sources sources={sources} />
        {cue ? (
          <p className="mt-4 flex gap-2 text-body text-pretty text-ink-2">
            <MousePointerClick aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-3" />
            <span>{cue}</span>
          </p>
        ) : null}
        {board.restarted ? (
          <p className="mt-4 text-small text-pretty text-ink-3">
            You had worked on this request before. The show uses a fresh copy, and yours comes back at the end.
          </p>
        ) : null}
      </div>

      <div className="mt-6 flex min-w-0 flex-col gap-6 md:max-lg:mt-0">
        {fields.length > 0 ? (
          <div className="flex flex-col gap-4">
            {fields.map((id) => (
              <GapField
                key={id}
                id={id}
                values={board.values}
                guess={board.requestsGuess}
                autoFocus={opened.at(-1) === id}
                onFill={(gap, value) => act({ do: "fill", id: gap, value })}
              />
            ))}
          </div>
        ) : null}
        <div>
          <h4 className="text-small font-medium text-ink-2">They should notice</h4>
          <p className="mt-1 text-body text-pretty">{board.notice}</p>
        </div>
        {board.handOver ? <HandOver link={board.link} act={act} /> : null}
        <Objections expected={board.expected} others={board.others} filled={filled} onGap={onGap} />
      </div>
    </div>
  );
}
