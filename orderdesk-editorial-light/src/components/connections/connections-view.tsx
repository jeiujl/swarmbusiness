"use client";

import clsx from "clsx";
import { KeyRound, RefreshCw, Route } from "lucide-react";
import { useCallback, useEffect, useMemo } from "react";
import { BrowserKey } from "@/components/connections/browser-key";
import type { Reference as Document } from "@/components/connections/calls";
import { ConnectionList } from "@/components/connections/connection-list";
import { Console, WalkButton } from "@/components/connections/console";
import { sendFromDesk } from "@/components/connections/console-request";
import { showCall, useConsole, walk } from "@/components/connections/console-state";
import { Errors } from "@/components/connections/errors";
import { Reference } from "@/components/connections/reference";
import { linkClass, Section } from "@/components/connections/section";
import type { Place } from "@/components/connections/setups";
import { Signatures } from "@/components/connections/signatures";
import type { Needs } from "@/components/connections/standing";
import { announce, Button, Notice, Page } from "@/components/ui";
import { checkServer, openSandbox, useServerLink, wakeServerLink, type ApiError } from "@/lib/api-client";
import { useCommands } from "@/lib/commands";
import { clockTime } from "@/lib/format";
import { useHydrated } from "@/lib/hooks";
import type { ServerStatus } from "@/server/api/schemas";
import type { ProblemCode, PROBLEMS } from "@/server/http/problem";

const PARTS = [
  { id: "key", label: "Your key" },
  { id: "try", label: "Try a call" },
  { id: "reference", label: "Reference" },
  { id: "signatures", label: "Signatures" },
  { id: "errors", label: "Errors" },
];

/** Where this server answers, which only the browser knows. */
function usePlace(): Place {
  const hydrated = useHydrated();
  const access = useServerLink((link) => (link.status?.mode === "live" ? link.status.access : null));
  return {
    origin: hydrated ? window.location.origin : "",
    organizationId: access?.organization.id ?? null,
    inboundAddresses: access?.inboundAddresses ?? [],
  };
}

function Trouble({ problem, problems }: { problem: ApiError; problems: typeof PROBLEMS }) {
  const known = problems[problem.code as ProblemCode] as (typeof PROBLEMS)[ProblemCode] | undefined;
  const title = problem.status ? `The server answered with an error, ${problem.status}` : "The server did not answer";
  return (
    <Notice live tone="stop" title={known?.title ?? title} className="mb-6">
      {known
        ? `${problem.message} ${known.fix}`
        : "Make sure that it is running, then check again. The screens go on working without it."}
    </Notice>
  );
}

/** Asked for by hand, so whoever cannot see the time change is told. */
async function checkAgain(): Promise<void> {
  await checkServer();
  const { status } = useServerLink.getState();
  if (status) announce(`Checked at ${clockTime(status.time)}`);
}

/** Puts a call on the console and takes the reader there. */
function goTo(callId: string) {
  showCall(callId);
  const section = document.getElementById("try")!;
  section.scrollIntoView({ block: "start" });
  section.querySelector<HTMLElement>("form button[type=submit]")?.focus({ preventScroll: true });
}

export function ConnectionsView({
  atFirst,
  reference,
  needs,
  problems,
  expected,
}: {
  /** What the server told everyone when it sent the page. */
  atFirst: ServerStatus | null;
  reference: Document;
  needs: Needs;
  problems: typeof PROBLEMS;
  /** The signature that the numbers on this page have to give. */
  expected: string;
}) {
  const { status: found, checking, problem } = useServerLink();
  const running = useConsole((s) => s.running !== null);
  const place = usePlace();
  const { calls } = reference;
  const status = found ?? (problem ? null : atFirst);
  const sandbox = status?.mode === "sandbox";

  useEffect(() => {
    wakeServerLink();
    if (!useServerLink.getState().checking) void checkServer();
  }, []);

  const runAll = useCallback(() => {
    const section = document.getElementById("try")!;
    section.scrollIntoView({ block: "start" });
    // Its own button, which stays put and says how it went.
    section.querySelector("button")?.focus({ preventScroll: true });
    void walk(calls);
  }, [calls]);

  useCommands(
    useMemo(() => {
      const group = "Connections";
      const onlySandbox = sandbox ? undefined : "Only a server without a database hands these out";
      return [
        { id: "connections.check", label: "Check the connections again", group, icon: RefreshCw, run: () => void checkAgain() },
        {
          id: "connections.sandbox-key",
          label: "Get a sandbox key",
          group,
          icon: KeyRound,
          keywords: ["api", "token"],
          disabled: onlySandbox,
          run: () => void openSandbox().catch(() => undefined),
        },
        {
          id: "connections.walk",
          label: "Run one order through the API",
          group,
          icon: Route,
          keywords: ["demo", "console"],
          disabled: sandbox ? undefined : "This would write to your real data",
          run: runAll,
        },
        {
          id: "connections.send",
          label: "Send the call on the console",
          group,
          keys: "mod+enter",
          whileTyping: true,
          run: () => {
            const { callId, running: busy } = useConsole.getState();
            if (!busy) void sendFromDesk(calls.find(({ id }) => id === callId)!);
          },
        },
      ];
    }, [calls, runAll, sandbox]),
  );

  return (
    <Page
      title="Connections"
      description="Everything on these screens runs in the browser. A server adds an API for your other systems, email in and out, and a direct line to your ERP."
      actions={
        <>
          {/* Its place is kept, because on a phone it stands before the button. */}
          <span className={clsx("text-small text-ink-3", !found && "invisible")}>
            Checked at {found ? clockTime(found.time) : "10:00 AM"}
          </span>
          <Button busy={checking} icon={<RefreshCw aria-hidden="true" className="size-3.5" />} onClick={() => void checkAgain()}>
            Check again
          </Button>
        </>
      }
    >
      {!found && !checking && problem ? <Trouble problem={problem} problems={problems} /> : null}

      <h2 className="sr-only">What runs, and what each connection adds</h2>
      <ConnectionList
        // Without a key a live server says nothing, and whether there is a key only the browser knows.
        status={sandbox ? status : found}
        checking={checking || (!found && !problem)}
        {...{ needs, place }}
        onProof={goTo}
      />

      <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-x-6 gap-y-1 text-body">
        {PARTS.map(({ id, label }) => (
          <a key={id} href={`#${id}`} className={`${linkClass} touch:py-2.5`}>
            {label}
          </a>
        ))}
      </nav>

      <Section
        id="key"
        title="This browser's key"
        lead="With a key, these screens can use what the server offers. It stays in this browser and goes to this server only."
      >
        <BrowserKey />
      </Section>

      <Section
        id="try"
        title="Try a call"
        lead="These are real calls to this server. The first six take one order from the contractor's email to the file your ERP imports."
        action={
          status?.mode === "live" ? null : <WalkButton disabled={!sandbox || running} onRun={runAll} />
        }
      >
        <Console calls={calls} problems={problems} mode={status?.mode} />
      </Section>

      <Section
        id="reference"
        title="Reference"
        lead={
          <>
            All addresses start with /api/v1. The same reference, for programs and for tools that make a client out of
            it, is the{" "}
            <a href="/api/v1/openapi.json" className={linkClass}>
              OpenAPI document
            </a>
            .
          </>
        }
      >
        <Reference document={reference} onTry={goTo} />
      </Section>

      <Section
        id="signatures"
        title="Signatures"
        lead="Every order that goes to your ERP is signed, so your side can tell that it comes from this server and is not a copy."
      >
        <Signatures expected={expected} />
      </Section>

      <Section
        id="errors"
        title="Errors"
        lead="Every error comes as JSON with a code that never changes, words for whoever reads the log, and the id of the request."
      >
        <Errors problems={problems} />
      </Section>
    </Page>
  );
}
