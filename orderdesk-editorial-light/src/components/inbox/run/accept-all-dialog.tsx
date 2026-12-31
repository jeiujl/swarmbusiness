"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { ItemName } from "@/components/order/item-name";
import { announce, Button, Checkbox, Dialog, KeyHint } from "@/components/ui";
import { money, plural } from "@/lib/format";
import { accountName } from "@/lib/inbox-filters";
import { useMe, useQuotes } from "@/lib/store";
import {
  GROUP_LABEL,
  needsALook,
  placeOf,
  suggestionFor,
  takenFor,
  unanswered,
  wordsOf,
  type Choice,
  type RunGroup,
  type RunQuestion,
} from "./questions";
import { acceptAll } from "./session";
import { Words } from "./words";

interface Pick {
  question: RunQuestion;
  choice: Choice;
  /** Why it is better looked at by itself, and not ticked. */
  doubt: string | null;
}

/** Takes our suggestion for a whole group, after a look at what that means. */
export function AcceptAllDialog({
  group,
  list,
  onClose,
  onAccepted,
}: {
  group: RunGroup | null;
  list: RunQuestion[];
  onClose: () => void;
  /** After it has closed on a yes. */
  onAccepted: () => void;
}) {
  return (
    <Dialog
      open={group !== null}
      onClose={onClose}
      width="lg"
      title={group ? GROUP_LABEL[group] : ""}
      description="Our suggestion for each. Untick the ones you want to look at yourself."
    >
      {group ? (
        <Picks list={unanswered(list).filter((question) => question.group === group)} onClose={onClose} onAccepted={onAccepted} />
      ) : null}
    </Dialog>
  );
}

function Picks({ list, onClose, onAccepted }: { list: RunQuestion[]; onClose: () => void; onAccepted: () => void }) {
  const me = useMe();
  const quotes = useQuotes();
  const [picks] = useState(() =>
    list.flatMap((question): Pick[] => {
      const choice = suggestionFor(question, me, quotes);
      return choice ? [{ question, choice, doubt: needsALook(question) }] : [];
    }),
  );
  const [ticked, setTicked] = useState(() => new Set(picks.filter(({ doubt }) => !doubt).map(({ question }) => question.id)));
  const taken = picks.filter(({ question }) => ticked.has(question.id));
  const keeps = taken.reduce((sum, { choice }) => sum + (choice.keeps ?? 0), 0);
  const others = list.length - picks.length;

  const toggle = (id: string) => {
    const next = new Set(ticked);
    if (!next.delete(id)) next.add(id);
    setTicked(next);
  };

  return (
    // A form, so Enter is a yes from any of its ticks, as it is everywhere else in the run.
    <form
      onSubmit={(event) => {
        event.preventDefault();
        acceptAll(taken);
        onClose();
        announce(`${plural(taken.length, "question")} answered`);
        onAccepted();
      }}
    >
      <ul className="-mt-1 divide-y divide-line border-y border-line">
        {picks.map(({ question, choice, doubt }) => {
          const { open, id } = question;
          const place = placeOf(question);
          const taken = takenFor(question, choice);
          return (
            <li key={id} className="py-2.5">
              <Checkbox
                checked={ticked.has(id)}
                onChange={() => toggle(id)}
                className="flex! [&>span:last-child]:flex-1"
                label={
                  <span className="grid grid-cols-[2fr_3fr] gap-x-6 gap-y-1 max-sm:grid-cols-1">
                    <span className="min-w-0">
                      <Words title={wordsOf(question)} className="block text-ink!">
                        {wordsOf(question)}
                      </Words>
                      <span title={accountName({ doc: open.doc, open })} className="block truncate text-small text-ink-3">
                        {accountName({ doc: open.doc, open })}
                        {place ? `, ${place}` : null}
                      </span>
                    </span>
                    <span className="min-w-0">
                      {taken.item ? <ItemName item={taken.item} wrap /> : null}
                      {taken.item && choice.item ? (
                        taken.qty ? <span className="block text-small">{taken.qty}</span> : null
                      ) : (
                        <span className="block font-medium">{choice.label}</span>
                      )}
                      {taken.doubt || doubt ? (
                        <span className="mt-0.5 flex items-start gap-1.5 text-small font-medium text-check">
                          <Eye aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                          <span>{[taken.doubt, doubt].filter(Boolean).join(" ")}</span>
                        </span>
                      ) : null}
                      <span className="block text-small text-ink-2">
                        {choice.keeps ? <span className="text-good">Keeps {money(choice.keeps)}</span> : taken.doubt ? null : choice.why}
                      </span>
                    </span>
                  </span>
                }
              />
            </li>
          );
        })}
      </ul>
      {others > 0 ? (
        <p className="mt-3 text-ink-2">
          {plural(others, "question")} in this group {others === 1 ? "takes" : "take"} more than a yes and {others === 1 ? "stays" : "stay"} open.
        </p>
      ) : null}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
        {keeps > 0 ? <p className="mr-auto font-medium text-good">Keeps {money(keeps)} of margin</p> : null}
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" disabled={taken.length === 0}>
          Accept {taken.length}
          <KeyHint keys="enter" onInk />
        </Button>
      </div>
    </form>
  );
}
