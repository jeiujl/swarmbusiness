import clsx from "clsx";
import type { PROBLEMS } from "@/server/http/problem";

const COLUMNS =
  "grid gap-x-6 gap-y-0.5 grid-cols-[2.25rem_minmax(0,1fr)] lg:grid-cols-[3rem_12rem_minmax(0,4fr)_minmax(0,7fr)]";

/** Every code an answer can carry. The type of each problem document points at its row here. */
export function Errors({ problems }: { problems: typeof PROBLEMS }) {
  return (
    <>
      <div aria-hidden="true" className={clsx(COLUMNS, "px-2 pb-2 text-micro font-medium text-ink-3 max-lg:hidden")}>
        <span>Status</span>
        <span>Code</span>
        <span>What it means</span>
        <span>What to do</span>
      </div>
      <ul className="border-t border-line">
        {Object.entries(problems)
          .sort(([, a], [, b]) => a.status - b.status)
          .map(([code, { status, title, fix }]) => (
            <li
              key={code}
              id={`error-${code}`}
              className={clsx(COLUMNS, "scroll-mt-24 border-b border-line px-2 py-3 text-body target:bg-carbon-wash")}
            >
              <span>{status}</span>
              <code className="font-mono text-small leading-5 break-words">{code}</code>
              <span className="max-lg:col-start-2 max-lg:mt-1">{title}</span>
              <span className="text-pretty text-ink-2 max-lg:col-start-2">{fix}</span>
            </li>
          ))}
      </ul>
    </>
  );
}
