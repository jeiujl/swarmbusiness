"use client";

import { ChevronRight, ExternalLink } from "lucide-react";
import type { Filled, GapId, Source } from "@/lib/pitch";
import type { Answer } from "@/lib/pitch-board";
import { Speech } from "./speech";

/** Where a figure in the script comes from, for the presenter to open before or after. */
export function Sources({ sources }: { sources: Source[] }) {
  return sources.map(({ label, url }) => (
    <p key={url} className="mt-2 text-small text-ink-3">
      Source:{" "}
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="rounded-tag text-carbon underline decoration-carbon-line underline-offset-3 hover:decoration-carbon"
      >
        {label}
        <ExternalLink aria-hidden="true" className="ml-1 inline size-3 align-[-1px]" />
        <span className="sr-only"> (opens a new tab)</span>
      </a>
    </p>
  ));
}

const SUMMARY =
  "flex cursor-pointer list-none items-start gap-1.5 py-2 hover:text-carbon touch:py-3 [&::-webkit-details-marker]:hidden";
const CHEVRON = "mt-0.5 size-4 shrink-0 text-ink-3 transition-transform duration-150";

function Said({ answer, filled, onGap }: { answer: Answer; filled: Filled; onGap: (id: GapId) => void }) {
  return (
    <details className="group/said border-t border-line first:border-t-0">
      <summary className={SUMMARY}>
        <ChevronRight aria-hidden="true" className={`${CHEVRON} group-open/said:rotate-90`} />
        <span className="min-w-0 text-body text-pretty">“{answer.they}”</span>
      </summary>
      <div className="flex flex-col gap-2 pb-3 pl-5.5 text-body text-pretty text-ink-2 [&_.font-semibold]:text-ink">
        {answer.say.map((words, i) => (
          <p key={i}>
            <Speech words={words} filled={filled} onGap={onGap} />
          </p>
        ))}
        <Sources sources={answer.sources} />
      </div>
    </details>
  );
}

/** What they are likely to say, with a short honest answer. The ones that belong to this step come first. */
export function Objections({
  expected,
  others,
  filled,
  onGap,
}: {
  expected: Answer[];
  others: Answer[];
  filled: Filled;
  onGap: (id: GapId) => void;
}) {
  const list = (answers: Answer[]) =>
    answers.map((answer) => <Said key={answer.id} answer={answer} filled={filled} onGap={onGap} />);
  return (
    <section aria-label="If they say">
      <h4 className="text-small font-medium text-ink-2">If they say</h4>
      <div className="mt-0.5">
        {list(expected)}
        {others.length > 0 ? (
          <details className="group/rest border-t border-line first:border-t-0">
            <summary className={`${SUMMARY} text-ink-2`}>
              <ChevronRight aria-hidden="true" className={`${CHEVRON} group-open/rest:rotate-90`} />
              {expected.length > 0 ? `${others.length} other things they may say` : `${others.length} things they may say`}
            </summary>
            <div className="border-t border-line pl-3">{list(others)}</div>
          </details>
        ) : null}
      </div>
    </section>
  );
}
