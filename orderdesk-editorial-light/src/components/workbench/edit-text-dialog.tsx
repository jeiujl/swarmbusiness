"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Dialog, toast, useThrowAway } from "@/components/ui";
import { roomFor } from "@/lib/attached";
import { useDesk } from "@/lib/store";
import type { SourceDoc, Span } from "@/lib/types";
import { editedText, keepEdited } from "./use-intake";

const ORIGINAL_STAYS = "The original stays as it came in.";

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

/** Corrects what was scanned or typed wrong, and reads it again as a request of its own. */
export function EditTextDialog({ doc, about, onClose }: { doc: SourceDoc; /** The row of a file that has to be typed in. */ about?: Span; onClose: () => void }) {
  const router = useRouter();
  const field = useRef<HTMLTextAreaElement>(null);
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

  const readAgain = () => {
    const text = field.current!.value;
    // A file with nothing typed below its name says no more than before.
    if (text.trim() === "" || (start.name && text === start.text)) return field.current!.focus();
    // Who sent it and when still hold, so the account and "by Thursday" do too.
    const corrected = { id: `paste-${Date.now()}`, origin: "paste" as const, attachment: undefined, text };
    const refused = useDesk.getState().open({ ...doc, ...corrected });
    if (refused) return toast({ tone: "check", title: refused.title, body: refused.help });
    close();
    router.push("/");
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
          ? `Your changes from before are still here. They are read as a new request. ${ORIGINAL_STAYS}`
          : start.name
            ? `Type or paste what ${start.name} says where the cursor is. It is read as a new request. ${ORIGINAL_STAYS}`
            : `Corrections are read as a new request. ${ORIGINAL_STAYS}`
      }
      footer={leaving.footer(
        <>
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
        onInput={({ currentTarget: { value } }) => {
          const differs = value !== start.text;
          setChanged(differs);
          keepEdited(doc.id, differs ? value : null);
          leaving.forget();
        }}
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
