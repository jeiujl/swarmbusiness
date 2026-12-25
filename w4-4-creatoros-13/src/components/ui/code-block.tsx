import { CopyButton } from "./copy-button";

/**
 * Something to copy into a terminal. Long lines wrap with an indent, so nobody
 * has to scroll sideways to read them. What gets copied is the text as given.
 */
export function CodeBlock({ code, copyLabel = "Copy" }: { code: string; copyLabel?: string }) {
  return (
    <div className="flex flex-col items-start gap-x-4 gap-y-3 rounded-sm border border-rule bg-sheet p-4 sm:flex-row sm:justify-between">
      <pre className="min-w-0 grow text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
        <code>
          {code.split("\n").map((line, index) => (
            <span key={index} className="block pl-5 -indent-5">
              {line}
            </span>
          ))}
        </code>
      </pre>
      <CopyButton text={code} label={copyLabel} size="sm" />
    </div>
  );
}
