"use client";

import clsx from "clsx";
import { ChevronDown, Circle, CircleCheck, Lock, TriangleAlert, type LucideIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Button, Skeleton } from "@/components/ui";
import { Code } from "@/components/connections/code";
import { SETUPS, type Place, type Setup, type Step } from "@/components/connections/setups";
import { isSet, standingOf, type Needs, type Standing } from "@/components/connections/standing";
import { TOUR } from "@/lib/tour";
import type { ServerStatus } from "@/server/api/schemas";

interface Look {
  icon: LucideIcon;
  mark: string;
  words: string;
}

function lookOf(id: string, standing: Exclude<Standing, { kind: "unknown" }>): Look {
  switch (standing.kind) {
    case "ready":
      return { icon: CircleCheck, mark: "text-good", words: id === "database" ? "Connected" : "Set up" };
    case "begun":
      return { icon: TriangleAlert, mark: "text-check", words: "Not finished" };
    case "off":
      return { icon: Circle, mark: "text-ink-3", words: id === "database" ? "Sandbox" : "Not set up" };
    case "locked":
      return { icon: Lock, mark: "text-ink-3", words: "Save a key to see this" };
  }
}

function State({ look: { icon: Icon, mark, words }, children }: { look: Look; children?: ReactNode }) {
  return (
    <>
      <span className="flex items-center gap-2 font-medium">
        <Icon aria-hidden="true" className={clsx("size-4 shrink-0", mark)} />
        {words}
      </span>
      {children ? <span className="mt-1 block pl-6 text-small text-ink-2">{children}</span> : null}
    </>
  );
}

/** The settings something waits for, one to a line. */
const Waits = ({ word, names }: { word: string; names: string[] }) => (
  <>
    {word}
    {names.map((name, i) => (
      <span key={name} className="block font-mono text-micro break-all">
        {name}
        {i < names.length - 1 ? <span className="sr-only">, </span> : null}
      </span>
    ))}
  </>
);

const COLUMNS =
  "grid gap-x-8 gap-y-2 sm:grid-cols-[minmax(0,1fr)_15rem] sm:pr-10 lg:grid-cols-[10rem_minmax(0,1fr)_16rem]";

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
  const retries = id === "erp" && standing.kind === "ready" && isSet("CRON_SECRET", status, needs) === false;

  return (
    <li className="border-b border-line">
      <div className={clsx("group/row relative py-4 transition-colors hover:bg-desk", COLUMNS)}>
        <h3 className="text-body font-medium sm:max-lg:col-span-2">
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
        <div className="max-w-[72ch] min-w-0 text-body text-pretty">
          <p>{gives}</p>
          {standing.kind === "ready" || (standing.kind === "unknown" && checking) ? null : (
            <p className="mt-1 text-small text-ink-3">{until}</p>
          )}
        </div>
        <div id={`${panel}-state`} className="min-w-0 text-body">
          {standing.kind !== "unknown" ? (
            <State look={lookOf(id, standing)}>
              {"missing" in standing ? (
                <Waits word={standing.kind === "begun" ? "Still needs" : "Needs"} names={standing.missing} />
              ) : retries ? (
                <Waits word="Sending again needs" names={["CRON_SECRET"]} />
              ) : null}
            </State>
          ) : checking ? (
            <>
              <Skeleton className="mt-1 h-3 w-24" />
              <span className="sr-only">Checking</span>
            </>
          ) : (
            <span className="text-ink-3">Not known</span>
          )}
        </div>
        <ChevronDown
          aria-hidden="true"
          className={clsx(
            "pointer-events-none absolute top-4.5 right-2 size-4 text-ink-3 transition-transform duration-150 group-hover/row:text-ink",
            open && "rotate-180",
          )}
        />
      </div>
      <div id={panel} hidden={!open} className={clsx("pt-4 pb-8", COLUMNS)}>
        <div className="min-w-0 sm:col-span-2 lg:col-start-2">
          <Steps steps={steps(place)} known={(setting) => isSet(setting, status, needs)} />
          {note ? <p className="mt-5 max-w-[72ch] text-body text-pretty text-ink-2">{note}</p> : null}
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

/** What runs by itself, what a server would add, and what each part of that is still waiting for. */
export function ConnectionList({
  status,
  checking,
  needs,
  place,
  onProof,
}: {
  status: ServerStatus | null;
  checking: boolean;
  needs: Needs;
  place: Place;
  onProof: (callId: string) => void;
}) {
  return (
    <div data-tour={TOUR.connections}>
      <ul className="border-t border-line">
        <li className={clsx("border-b border-line py-4", COLUMNS)}>
          <h3 className="text-body font-medium sm:max-lg:col-span-2">These screens</h3>
          <p className="max-w-[72ch] text-body text-pretty">
            Reading requests, matching, prices and stock, approvals, quotes, PDFs, ERP files and reports. All of it
            runs in this browser, on the data the browser holds.
          </p>
          <div className="text-body">
            <State look={{ icon: CircleCheck, mark: "text-good", words: "On" }}>Needs nothing</State>
          </div>
        </li>
        {SETUPS.map((setup) => (
          <Row key={setup.id} {...{ setup, status, checking, needs, place, onProof }} />
        ))}
      </ul>
      <p className="mt-3 max-w-[90ch] text-small text-pretty text-ink-3">
        Settings go into .env.local, or into the environment of your host, and count after a restart. .env.example
        explains every one of them. Their values are never shown here.
      </p>
    </div>
  );
}
