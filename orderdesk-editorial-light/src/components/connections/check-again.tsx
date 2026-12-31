"use client";

import clsx from "clsx";
import { RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { announce, Button, Notice } from "@/components/ui";
import { checkServer, useServerLink, wakeServerLink } from "@/lib/api-client";
import { clockTime } from "@/lib/format";
import type { ServerStatus } from "@/server/api/schemas";
import type { ProblemCode, PROBLEMS } from "@/server/http/problem";

/** Asked for by hand, so whoever cannot see the time change is told. */
export async function checkAgain(): Promise<void> {
  await checkServer();
  const { status } = useServerLink.getState();
  if (status) announce(`Checked at ${clockTime(status.time)}`);
}

/** How the server stands: what it told everyone when it sent the page, until it has answered this browser. */
export function useServerStatus(atFirst: ServerStatus | null) {
  const { status: found, checking, problem } = useServerLink();
  useEffect(() => {
    wakeServerLink();
    if (!useServerLink.getState().checking) void checkServer();
  }, []);
  const status = found ?? (problem ? null : atFirst);
  return { found, status, sandbox: status?.mode === "sandbox", checking: checking || (!found && !problem) };
}

export function CheckAgain({ size }: { size?: "sm" }) {
  const { status, checking } = useServerLink();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {/* Its place is kept, because on a phone it stands before the button. */}
      <span className={clsx("text-small text-ink-3", !status && "invisible")}>
        Checked at {status ? clockTime(status.time) : "10:00 AM"}
      </span>
      <Button size={size} busy={checking} icon={<RefreshCw aria-hidden="true" className="size-3.5" />} onClick={() => void checkAgain()}>
        Check again
      </Button>
    </div>
  );
}

/** What is wrong with the server, while it does not answer as it should. */
export function Trouble({ problems }: { problems: typeof PROBLEMS }) {
  const { status, checking, problem } = useServerLink();
  if (status || checking || !problem) return null;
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
