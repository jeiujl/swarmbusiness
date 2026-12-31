"use client";

import clsx from "clsx";
import { ChevronDown, ChevronRight, Circle, CircleCheck, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { Button, Skeleton } from "@/components/ui";
import { Code } from "@/components/connections/code";
import { SETUPS, type Place, type Setup, type Step } from "@/components/connections/setups";
import { isSet, standingOf, type Needs, type Standing } from "@/components/connections/standing";
import { plural } from "@/lib/format";
import { TOUR } from "@/lib/tour";
import type { ServerStatus } from "@/server/api/schemas";

interface Look {
  icon: LucideIcon;
  mark: string;
  words: string;
  /** What is still to do, and by whom. */
  next?: string;
}

function lookOf(standing: Exclude<Standing, { kind: "unknown" }>): Look {
  switch (standing.kind) {
    case "ready":
      return { icon: CircleCheck, mark: "text-good", words: "Set up" };
    case "begun":
      return {
        icon: TriangleAlert,
        mark: "text-check",
        words: "Not finished",
        next: `${plural(standing.missing.length, "setting")} still missing`,
      };
    case "off":
      return { icon: Circle, mark: "text-ink-3", words: "Not set up", next: "Your IT person sets this up" };
    case "locked":
      return { icon: Lock, mark: "text-ink-3", words: "Not shown", next: "Save a key to see this" };
  }
}

const State = ({ look: { icon: Icon, mark, words, next } }: { look: Look }) => (
  <>
    <span className="flex items-center gap-2 font-medium">
      <Icon aria-hidden="true" className={clsx("size-4 shrink-0", mark)} />
      {words}
    </span>
    {next ? <span className="mt-0.5 block pl-6 text-small text-ink-2">{next}</span> : null}
  </>
);

const COLUMNS =
  "grid gap-x-10 gap-y-2 pr-10 sm:grid-cols-[minmax(0,1fr)_14rem] lg:grid-cols-[12rem_minmax(0,1fr)_14rem]";
const NAME = "text-body font-semibold sm:max-lg:col-span-2";
const ROW = clsx("group/row relative py-5 transition-colors hover:bg-desk", COLUMNS);
const CHEVRON = "pointer-events-none absolute top-5.5 right-2 size-4 text-ink-3 group-hover/row:text-ink";

/** What it gives, and what you do without it. */
const About = ({ gives, until }: { gives: string; until?: string }) => (
  <div className="max-w-[68ch] min-w-0 text-body text-pretty">
    <p>{gives}</p>
    {until ? <p className="mt-1 text-ink-2">{until}</p> : null}
  </div>
);

function Row({
  setup: { id, name, gives, until, steps, note, proof },
  status,
  checking,
  needs,
  place,
  onProof,
}: {
  setup: Setup;
  status: ServerStatus | null;
  checking: boolean;
  needs: Needs;
  place: Place;
  onProof: (callId: string) => void;
}) {
  const panel = useId();
  const [open, setOpen] = useState(false);
  const standing = standingOf(id, status, needs);
  // Everything is there but the part that sends a quote again.
  const sendsOnce = id === "erp" && standing.kind === "ready" && isSet("CRON_SECRET", status, needs) === false;
  const databaseFirst = id !== "database" && "missing" in standing && standing.missing.includes("DATABASE_URL");

  return (
    <li className="border-b border-line">
      <div className={ROW}>
        <h3 className={NAME}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panel}
            aria-describedby={`${panel}-state`}
            onClick={() => setOpen(!open)}
            className="text-left after:absolute after:inset-0"
          >
            {name}
          </button>
        </h3>
        <About
          gives={gives}
          until={standing.kind === "ready" || (standing.kind === "unknown" && checking) ? undefined : until}
        />
        <div id={`${panel}-state`} className="min-w-0 text-body">
          {standing.kind !== "unknown" ? (
            <State look={{ ...lookOf(standing), ...(sendsOnce && { next: "Sending again is still to do" }) }} />
          ) : checking ? (
            <>
              <Skeleton className="mt-1 h-3 w-24" />
              <span className="sr-only">Checking</span>
            </>
          ) : (
            <span className="text-ink-3">Not known</span>
          )}
        </div>
        <ChevronDown aria-hidden="true" className={clsx(CHEVRON, "transition-transform duration-150", open && "rotate-180")} />
      </div>
      <div id={panel} hidden={!open} className={clsx("pt-2 pb-8", COLUMNS)}>
        <div className="min-w-0 sm:col-span-2 lg:col-start-2">
          <h4 className="mb-4 font-medium">For your IT person</h4>
          {databaseFirst ? <p className="mb-4 text-pretty text-ink-2">Set up the database first. On a live site nothing goes out without it.</p> : null}
          <Steps steps={steps(place)} known={(setting) => isSet(setting, status, needs)} />
          <p className="mt-5 max-w-[72ch] text-small text-pretty text-ink-2">
            Settings go into .env.local, or into the environment of your host, and count after a restart. .env.example
            explains every one of them. Their values are never shown here.
          </p>
          {note ? <p className="mt-3 max-w-[72ch] text-small text-pretty text-ink-2">{note}</p> : null}
          <Button size="sm" className="mt-5" onClick={() => onProof(proof.callId)}>
            {proof.label}
          </Button>
        </div>
      </div>
    </li>
  );
}

function Steps({ steps, known }: { steps: Step[]; known: (setting: string) => boolean | null }) {
  return (
    <ol className="flex max-w-[52rem] flex-col gap-5">
      {steps.map(({ say, code, settings, more }, i) => (
        <li key={i} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2 text-body">
          <span aria-hidden="true" className="text-ink-3">
            {i + 1}
          </span>
          <div className="min-w-0">
            <p className="max-w-[72ch] text-pretty">{say}</p>
            {settings ? <Settings lines={settings} known={known} /> : null}
            {code ? <Code text={code.text} label={code.label} className="mt-2" /> : null}
            {more ? <p className="mt-2 text-small text-ink-2">{more}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Lines for .env.local, each with whether the server has that setting already. */
function Settings({ lines, known }: { lines: string[]; known: (setting: string) => boolean | null }) {
  return (
    <Code text={lines.join("\n")} label={lines.length > 1 ? "Copy the settings" : "Copy the setting"} className="mt-2">
      {lines.map((line) => {
        const there = known(line.split("=")[0]);
        return (
          <span key={line} className="flex flex-wrap justify-between gap-x-4">
            <span className="min-w-0">{line}</span>
            {there === null ? null : (
              <span className={clsx("font-sans", there ? "text-good" : "text-ink-3")}>
                {there ? "Set" : "Missing"}
              </span>
            )}
          </span>
        );
      })}
    </Code>
  );
}

/** What each connection adds, what the app does until then, and how it stands. */
export function ConnectionList({
  status,
  checking,
  needs,
  place,
  calls,
  onProof,
}: {
  status: ServerStatus | null;
  checking: boolean;
  needs: Needs;
  place: Place;
  /** How many calls the API has. */
  calls: number;
  onProof: (callId: string) => void;
}) {
  return (
    <ul data-tour={TOUR.connections} className="border-t border-line">
      <li className={clsx("border-b border-line py-5", COLUMNS)}>
        <h3 className={NAME}>Works now</h3>
        <About gives="Reading, matching, prices, stock, approvals, quotes, ERP files and reports." />
        <div className="text-body">
          <State look={{ icon: CircleCheck, mark: "text-good", words: "On", next: "Nothing to set up" }} />
        </div>
      </li>
      {SETUPS.map((setup) => (
        <Row key={setup.id} {...{ setup, status, checking, needs, place, onProof }} />
      ))}
      <li className="border-b border-line">
        <div className={ROW}>
          <h3 className={NAME}>
            <Link href="/connections/api" className="after:absolute after:inset-0">
              API for your own programs
            </Link>
          </h3>
          <About gives={`${calls} calls for requests, orders and quotes. Your programmer can try each one.`} />
          <ChevronRight aria-hidden="true" className={CHEVRON} />
        </div>
      </li>
    </ul>
  );
}
