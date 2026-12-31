"use client";

import clsx from "clsx";
import { Button, Quoted } from "@/components/ui";
import { useOpenRequest } from "@/components/quotes/actions";
import { docOf, useDesk, type OpenOrder } from "@/lib/store";
import { GUTTER, Unfold } from "./issue-frame";

/** What they wrote about the quote that is being revised, above the lines it is about. */
export function Answered({ open: { work } }: { open: OpenOrder }) {
  const docs = useDesk((s) => s.docs);
  const openRequest = useOpenRequest();
  if (work.approved || !work.answers?.length) return null;
  return (
    <Unfold>
      <section aria-labelledby="answered" className={clsx("border-t border-line pt-3 pb-3.5", GUTTER)}>
        <h3 id="answered" data-answered="" tabIndex={-1} className="rounded-tag text-small text-ink-3">
          What they want changed
        </h3>
        <ul className="mt-0.5">
          {work.answers.map(({ docId, words }) => {
            const message = docOf({ docs }, docId);
            return (
              <li key={docId} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-1">
                <p className="min-w-0 flex-1 basis-64 text-pretty">
                  <Quoted>{words}</Quoted>
                </p>
                {message ? (
                  <Button size="sm" variant="quiet" onClick={() => openRequest(message)}>
                    Open their message
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </Unfold>
  );
}
