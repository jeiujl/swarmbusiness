"use client";

import { Button } from "@/components/ui";
import { RECOVERY_HELP, startOver } from "./start-over";

/** What to do when a page breaks. Saved data is the likeliest cause, so clearing it is on offer. */
export function ErrorNote({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto w-full max-w-md">
      <h1 className="text-xl font-semibold text-balance">This page stopped working</h1>
      <p className="mt-1.5 text-base text-pretty text-ink-2">{RECOVERY_HELP}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="primary" onClick={retry}>
          Try again
        </Button>
        <Button onClick={startOver}>Reset sample data</Button>
      </div>
      <details className="mt-6 text-sm text-ink-2">
        <summary className="w-fit cursor-pointer rounded-xs py-1 hover:text-ink">
          Details for a developer
        </summary>
        <pre className="num mt-2 max-h-48 overflow-auto rounded-md border bg-card p-3 text-xs whitespace-pre-wrap select-text">
          {describe(error)}
        </pre>
      </details>
    </div>
  );
}

function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const digest = "digest" in error ? `\nReference: ${error.digest}` : "";
  return `${error.name}: ${error.message}${digest}`;
}
