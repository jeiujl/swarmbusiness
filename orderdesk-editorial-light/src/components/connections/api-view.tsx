"use client";

import { KeyRound, RefreshCw, Route } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo } from "react";
import { BrowserKey } from "@/components/connections/browser-key";
import type { Reference as Document } from "@/components/connections/calls";
import { CheckAgain, checkAgain, Trouble, useServerStatus } from "@/components/connections/check-again";
import { Console, WalkButton } from "@/components/connections/console";
import { sendFromDesk } from "@/components/connections/console-request";
import { showCall, useConsole, walk } from "@/components/connections/console-state";
import { Errors } from "@/components/connections/errors";
import { Reference } from "@/components/connections/reference";
import { linkClass, Section } from "@/components/connections/section";
import { Signatures } from "@/components/connections/signatures";
import { Page } from "@/components/ui";
import { openSandbox } from "@/lib/api-client";
import { useCommands } from "@/lib/commands";
import type { ServerStatus } from "@/server/api/schemas";
import type { PROBLEMS } from "@/server/http/problem";

const PARTS = [
  { id: "key", label: "Your key" },
  { id: "try", label: "Try a call" },
  { id: "reference", label: "Reference" },
  { id: "signatures", label: "Signatures" },
  { id: "errors", label: "Errors" },
];

/** Puts a call on the console and takes the reader there. */
function goTo(callId: string) {
  showCall(callId);
  const section = document.getElementById("try")!;
  section.scrollIntoView({ block: "start" });
  section.querySelector<HTMLElement>("form button[type=submit]")?.focus({ preventScroll: true });
}

/** For whoever writes the other side: a key, every call to try, and how orders and errors arrive. */
export function ApiView({
  atFirst,
  reference,
  problems,
  expected,
}: {
  /** What the server told everyone when it sent the page. */
  atFirst: ServerStatus | null;
  reference: Document;
  problems: typeof PROBLEMS;
  /** The signature that the numbers on this page have to give. */
  expected: string;
}) {
  const { status, sandbox } = useServerStatus(atFirst);
  const running = useConsole((s) => s.running !== null);
  const { calls } = reference;

  // A row on Connections leads here to one call, and an error of the API to its explanation.
  useEffect(() => {
    const { hash } = window.location;
    if (hash === "#try") goTo(useConsole.getState().callId);
    else if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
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
      title="API"
      description={
        <>
          Requests, orders and quotes for your own programs.{" "}
          <Link href="/connections" className={`${linkClass} whitespace-nowrap`}>
            Back to Connections
          </Link>
        </>
      }
      actions={<CheckAgain />}
    >
      <Trouble problems={problems} />

      <nav aria-label="On this page" className="flex flex-wrap gap-x-6 gap-y-1 text-body">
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
