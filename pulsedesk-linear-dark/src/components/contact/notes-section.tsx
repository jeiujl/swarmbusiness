"use client";

import { type Dispatch, type RefObject, type SetStateAction, useId } from "react";
import { TimeAgo, undoable } from "@/components/lead";
import { Button, Textarea, toast } from "@/components/ui";
import { useFill, useLeadEvents, usePulse } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { Section } from "./section";

/** What the team wants to remember. Never sent to anyone. */
export function NotesSection({
  lead,
  draft,
  setDraft,
  inputRef,
}: {
  lead: Lead;
  /** Held by the page, so half a note survives a look at the messages. */
  draft: string;
  setDraft: Dispatch<SetStateAction<string>>;
  /** Lets "Add note" put the cursor here. */
  inputRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const fill = useFill();
  const events = useLeadEvents(lead.id);
  const hintId = useId();
  const body = draft.trim();
  const notes = events.filter((event) => event.kind === "note").reverse();

  const save = () => {
    if (!body) return;
    const putBack = undoable(lead.id, () => usePulse.getState().addNote(lead.id, body));
    setDraft("");
    toast({
      title: "Note saved",
      action: {
        label: "Undo",
        onClick: () => {
          putBack();
          setDraft((typed) => typed || body);
        },
      },
    });
  };

  return (
    <Section title="Notes">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        className="flex flex-col gap-2"
      >
        <Textarea
          ref={inputRef}
          aria-label="New note"
          aria-describedby={hintId}
          placeholder="Best time to call, who decides"
          rows={1}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
            event.preventDefault();
            save();
          }}
          className="field-sizing-content max-h-40 min-h-8 resize-none pointer-coarse:min-h-11"
        />
        <div className="flex items-center justify-between gap-3">
          <p id={hintId} className="text-xs text-ink-3">
            Only your team sees notes.
          </p>
          {body && (
            <Button type="submit" size="sm" hotkey="mod+enter">
              Save note
            </Button>
          )}
        </div>
      </form>
      {notes.length > 0 && (
        <ul className="flex flex-col">
          {notes.map(({ id, at, author, body: text }) => (
            <li key={id} className="border-t py-2 last:pb-0">
              <p className="break-words whitespace-pre-wrap">{fill(text, lead)}</p>
              <p className="mt-0.5 text-xs text-ink-3">
                {fill(author, lead)}, <TimeAgo at={at} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
