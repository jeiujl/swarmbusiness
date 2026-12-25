"use client";

import clsx from "clsx";
import { AppWindow } from "lucide-react";
import { useId } from "react";
import { Button, Kbd, Notice, Radio } from "@/components/ui";
import { clockLabel, elapsed, TRACKS, type GapId, type TrackId } from "@/lib/pitch";
import type { Act, Board } from "@/lib/pitch-board";
import { GapField } from "./gap-field";

const KEYS: { keys: string; does: string }[] = [
  { keys: "arrowright", does: "goes on, and so does a clicker" },
  { keys: "arrowleft", does: "goes back" },
  { keys: "h", does: "hides these notes" },
  { keys: "escape", does: "ends it and puts everything back" },
];

/** Short enough to stand two in a row. */
const SHORT: GapId[] = ["who", "company", "requests", "price"];

/** Before the first step: which story, what only the presenter knows, and what it does to the desk. */
export function PrepCard({
  board,
  act,
  canOpenSecond,
}: {
  board: Board;
  act: (act: Act) => void;
  canOpenSecond: boolean;
}) {
  const name = useId();
  const { track, asks, values, prep } = board;
  const { props, leftOut, goOn, leftover } = prep;

  return (
    <div className="gap-x-8 md:max-lg:grid md:max-lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-6">
        <fieldset>
          <legend className="sr-only">Who are you talking to?</legend>
          <div className="flex flex-col gap-3">
            {(Object.keys(TRACKS) as TrackId[]).map((id) => (
              <Radio
                key={id}
                name={name}
                label={<span className="font-medium">{TRACKS[id].label}</span>}
                hint={TRACKS[id].about}
                checked={track === id}
                onChange={() => act({ do: "track", track: id })}
              />
            ))}
          </div>
        </fieldset>

        {goOn ? (
          <Button size="sm" className="self-start" onClick={() => act({ do: "go-on" })}>
            Go on at {clockLabel(elapsed(goOn.clock, 0))}, {goOn.title}
          </Button>
        ) : null}

        {leftover !== null ? (
          <Notice
            title={leftover ? `The numbers for ${leftover} are still in` : "The calculator has numbers in it"}
            action={
              <Button size="sm" onClick={() => act({ do: "clear" })}>
                Start clean
              </Button>
            }
          >
            Keep them if this is the same conversation.
          </Notice>
        ) : null}

        <section aria-label="What only you know">
          <h3 className="text-body font-semibold">What only you know</h3>
          <p className="mt-0.5 mb-3 text-small text-pretty text-ink-2">
            It goes into the script and the calculator. Whatever you leave empty stays a visible blank.
          </p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 lg:max-[1100px]:grid-cols-1">
            {asks.map((id) => (
              <div key={id} className={clsx(!SHORT.includes(id) && "col-span-full")}>
                <GapField
                  id={id}
                  values={values}
                  guess={board.requestsGuess}
                  onFill={(gap, value) => act({ do: "fill", id: gap, value })}
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-6 flex min-w-0 flex-col gap-6 md:max-lg:mt-0">
        {canOpenSecond ? (
          <div>
            <Button size="sm" icon={<AppWindow className="size-3.5" />} onClick={() => act({ do: "window" })}>
              Open notes in a second window
            </Button>
            <p className="mt-1.5 text-small text-pretty text-ink-2">
              Share this window and keep that one to yourself.
            </p>
          </div>
        ) : null}

        <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-2 text-small text-ink-2 touch:hidden">
          {KEYS.map(({ keys, does }) => (
            <div key={keys} className="contents">
              <dt>
                <Kbd keys={keys} />
              </dt>
              <dd>{does}</dd>
            </div>
          ))}
        </dl>

        <section aria-label="What it does to this desk">
          <h3 className="text-body font-semibold">What it does to this desk</h3>
          <p className="mt-0.5 text-small text-pretty text-ink-2">
            It works on fresh copies of these samples and files one quote. When you end it, the desk, the calculator and
            this page are as you left them.
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-body">
            {props.map(({ title, worked }) => (
              <li key={title}>
                {title}
                {worked ? <span className="text-small text-ink-3"> (you worked on this one before)</span> : null}
              </li>
            ))}
          </ul>
          {leftOut.length > 0 ? (
            <>
              <p className="mt-3 text-small font-medium text-ink-2">Not in it today</p>
              <ul className="mt-0.5 flex flex-col gap-1 text-small text-pretty text-ink-2">
                {leftOut.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
