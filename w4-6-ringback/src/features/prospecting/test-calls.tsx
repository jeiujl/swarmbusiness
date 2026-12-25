import { Lamp } from "@/components/ui/lamp";
import { formatDay, formatTime } from "@/lib/time";
import type { TestCall } from "@/lib/types";
import { sayResult, TEST_RESULT_LAMP } from "./words";

/** Every test call, latest first: how it ended, when it was, and what the tester wrote down. */
export function TestCalls({ calls }: { calls: readonly TestCall[] }) {
  if (calls.length === 0) {
    return <p className="text-muted">Nobody has rung this shop after 6 PM yet.</p>;
  }
  return (
    <ol className="flex flex-col gap-3">
      {calls.map((call) => (
        <li key={call.at} className="grid grid-cols-[auto_1fr] gap-x-2">
          <Lamp tone={TEST_RESULT_LAMP[call.result]} className="mt-1" />
          <p className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-medium">{sayResult(call)}</span>
            <span className="text-sm whitespace-nowrap text-muted">
              {formatDay(call.at)} <span className="font-mono text-xs">{formatTime(call.at)}</span>
            </span>
          </p>
          <p className="col-start-2 mt-0.5">{call.note}</p>
        </li>
      ))}
    </ol>
  );
}
