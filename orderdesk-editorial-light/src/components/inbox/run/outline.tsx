"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button, Progress } from "@/components/ui";
import { count } from "@/lib/format";
import { useQuotes } from "@/lib/store";
import { briefOf, GROUP_LABEL, GROUPS, unanswered, wordsOf, type RunGroup, type RunQuestion } from "./questions";
import { Words } from "./words";

/** Every question of the run: what is left, what was answered, and a way to any of them. */
export function Outline({
  list,
  current,
  acceptable,
  onShow,
  onAcceptAll,
}: {
  list: RunQuestion[];
  current: RunQuestion | null;
  /** Groups where a yes to all of them is an answer. */
  acceptable: RunGroup[];
  onShow: (question: RunQuestion) => void;
  onAcceptAll: (group: RunGroup) => void;
}) {
  const left = unanswered(list).length;
  const quotes = useQuotes();
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    here.current?.scrollIntoView({ block: "nearest" });
  }, [current?.id]);

  return (
    // Inherited twice, so the head hides what scrolls under it on either ground it is shown on.
    // What takes the focus stops below that head, in the pane and in the drawer.
    <nav aria-label="Questions" className="bg-inherit pb-6 [&_button]:scroll-mt-16">
      <div className="sticky top-0 z-1 bg-inherit px-(--side,1rem) pt-4 pb-3">
        <p role="status" className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">{left === 0 ? "All answered" : `${count(left)} left`}</span>
          <span className="text-small text-ink-3">{left === 0 ? count(list.length) : `of ${count(list.length)}`}</span>
        </p>
        <Progress label="Questions answered" value={list.length - left} max={list.length} className="mt-2" />
      </div>
      {GROUPS.map((group) => {
        const questions = list.filter((question) => question.group === group);
        if (questions.length === 0) return null;
        const open = unanswered(questions).length;
        return (
          <section key={group} aria-label={GROUP_LABEL[group]} className="mt-3">
            <div className="flex min-h-8 items-center justify-between gap-2 px-(--side,1rem)">
              <h2 className="font-medium">
                {GROUP_LABEL[group]} <span className="font-normal text-ink-3">{open > 0 ? count(open) : null}</span>
              </h2>
              {acceptable.includes(group) ? (
                <Button
                  variant="quiet"
                  size="sm"
                  className="-mr-2"
                  aria-label={`Accept all in ${GROUP_LABEL[group]}`}
                  onClick={() => onAcceptAll(group)}
                >
                  Accept all
                </Button>
              ) : null}
            </div>
            <ul>
              {questions.map((question) => {
                const at = question.id === current?.id;
                const words = wordsOf(question);
                return (
                  <li key={question.id}>
                    <button
                      ref={at ? here : undefined}
                      type="button"
                      aria-current={at || undefined}
                      title={words || undefined}
                      onClick={() => onShow(question)}
                      className={clsx(
                        "relative block w-full py-1.5 px-(--side,1rem) text-left -outline-offset-2",
                        at ? "bg-paper before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-carbon" : "hover:bg-well",
                      )}
                    >
                      <Words className={clsx("block truncate", at ? "text-ink!" : question.answer && "text-ink-3!")}>
                        {words}
                      </Words>
                      <span className="flex items-center gap-1 text-small text-ink-2">
                        {question.answer ? (
                          <>
                            <Check aria-hidden="true" className="size-3.5 shrink-0 text-good" />
                            <span className="sr-only">Answered: </span>
                            <span className="truncate">{question.answer.said}</span>
                          </>
                        ) : (
                          <span className="truncate">{briefOf(question, quotes)}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </nav>
  );
}
