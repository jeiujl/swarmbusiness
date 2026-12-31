"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Dialog, toast, useThrowAway } from "@/components/ui";
import { roomFor } from "@/lib/attached";
import { editOf } from "@/lib/corrected";
import { isDecided, linesAt } from "@/lib/decisions";
import { plural } from "@/lib/format";
import { docOf, openOrder, undoable, useDesk, type OpenOrder } from "@/lib/store";
import type { TooLong } from "@/lib/too-long";
import type { Span } from "@/lib/types";
import { selectLine, useBench } from "./bench";
import { editedText, keepEdited } from "./use-intake";

const KEPT = "Lines you leave as they are keep what you decided on them.";

/** Puts the cursor somewhere in a long text, in the middle of what is on show. */
function goTo(field: HTMLTextAreaElement, at: number) {
  const { value } = field;
  // Rows wrap, so only the height of all that stands above says how far down it is.
  field.style.height = "0";
  field.value = value.slice(0, at);
  const above = field.scrollHeight;
  field.value = value;
  field.style.height = "";
  field.setSelectionRange(at, at);
  field.scrollTop = above - field.clientHeight / 2;
}

/** What reading it again did to the order. name is the file somebody typed in. */
function outcomeOf(before: OpenOrder, now: OpenOrder, more: number, name: string | null) {
  const asks = now.order.lines.flatMap(({ issues }, i) => (issues.some(({ code }) => code === "look-again") ? [i + 1] : []));
  const decided = [...Object.values(before.work.decisions), ...(before.behind ?? [])].some(isDecided);
  const kept = asks.length > 0 ? `What you decided is kept, except on ${linesAt(asks)}.` : "What you decided is kept.";
  return {
    title: name && more > 0 ? `${plural(more, "line")} added from ${name}` : "The text is read again",
    body: decided ? kept : `${plural(now.order.lines.length, "line")} on the order now.`,
  };
}

/** Puts right what was scanned or typed wrong. It is read again as the same order. */
export function EditTextDialog({ open, about, onClose }: { open: OpenOrder; /** The row of a file that has to be typed in. */ about?: Span; onClose: () => void }) {
  const { doc } = open;
  const field = useRef<HTMLTextAreaElement>(null);
  const came = docOf(useDesk.getState(), doc.id)!.text;
  const isEdited = doc.text !== came;
  // From before a reload, or a look at another page.
  const [before] = useState(() => editedText(doc.id));
  const [changed, setChanged] = useState(before !== null);
  const [start] = useState(() => (about ? roomFor(doc.text, about) : { text: doc.text, at: null, name: null }));
  useEffect(() => {
    if (before === null && start.at !== null) goTo(field.current!, start.at);
  }, [before, start]);

  const close = () => {
    keepEdited(doc.id, null);
    onClose();
  };
  const leaving = useThrowAway({ changed, onThrowAway: close, onKeep: () => field.current!.focus() });

  const typed = (value: string) => {
    const differs = value !== start.text;
    setChanged(differs);
    keepEdited(doc.id, differs ? value : null);
    leaving.forget();
  };

  const readAgain = () => {
    const text = field.current!.value;
    // A file with nothing typed below its name says no more than before.
    if (text.trim() === "" || (start.name && text === start.text)) return field.current!.focus();
    if (text === doc.text) return close();
    let refused: TooLong | null = null;
    const undo = undoable([doc.id], () => {
      refused = useDesk.getState().correctText(doc.id, text);
    });
    if (refused) {
      const { title, help }: TooLong = refused;
      return toast({ tone: "check", title, body: help });
    }
    const now = openOrder(useDesk.getState(), doc.id)!;
    const edit = editOf(doc.text, text);
    const more = now.order.lines.filter(({ source }) => edit.isNew(source));
    toast({ ...outcomeOf(open, now, more.length, start.name), action: { label: "Undo", run: undo } });
    close();
    if (more.length === 0) return;
    // On a phone the text is on the other side.
    useBench.setState({ side: "order" });
    requestAnimationFrame(() => selectLine(more[0].id, { focus: true }));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      onLeave={leaving.onLeave}
      width="lg"
      title="Edit the text"
      description={
        before !== null
          ? `Your changes from before are still here. ${KEPT}`
          : start.name
            ? `Type or paste what ${start.name} says where the cursor is. It goes on this order, and what you decided so far stays.`
            : KEPT
      }
      footer={leaving.footer(
        <>
          {isEdited ? (
            <Button
              variant="quiet"
              className="mr-auto -ml-3.5 max-sm:w-full max-sm:justify-start"
              onClick={() => {
                field.current!.value = came;
                typed(came);
                field.current!.focus();
              }}
            >
              Back to what came in
            </Button>
          ) : null}
          <Button onClick={leaving.ask}>Cancel</Button>
          <Button variant="primary" onClick={readAgain}>
            Read it again
          </Button>
        </>,
      )}
    >
      <textarea
        ref={field}
        aria-label="Text of the request"
        data-autofocus
        spellCheck={false}
        defaultValue={before ?? start.text}
        onInput={({ currentTarget: { value } }) => typed(value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
          event.preventDefault();
          event.stopPropagation();
          readAgain();
        }}
        className="h-[min(52vh,30rem)] w-full resize-none rounded-control border border-edge p-4 font-serif text-lead"
      />
    </Dialog>
  );
}
