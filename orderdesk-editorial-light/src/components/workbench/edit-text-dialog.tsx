"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Dialog, useThrowAway } from "@/components/ui";
import { useDesk } from "@/lib/store";
import type { SourceDoc } from "@/lib/types";
import { editedText, keepEdited } from "./use-intake";

/** Corrects what was scanned or typed wrong, and reads it again as a request of its own. */
export function EditTextDialog({ doc, onClose }: { doc: SourceDoc; onClose: () => void }) {
  const router = useRouter();
  const field = useRef<HTMLTextAreaElement>(null);
  // From before a reload, or a look at another page.
  const [before] = useState(() => editedText(doc.id));
  const [changed, setChanged] = useState(before !== null);

  const close = () => {
    keepEdited(doc.id, null);
    onClose();
  };
  const leaving = useThrowAway({ changed, onThrowAway: close, onKeep: () => field.current!.focus() });

  const readAgain = () => {
    const text = field.current!.value;
    if (text.trim() === "") return field.current!.focus();
    // Who sent it and when still hold, so the account and "by Thursday" do too.
    const corrected = { id: `paste-${Date.now()}`, origin: "paste" as const, attachment: undefined, text };
    useDesk.getState().open({ ...doc, ...corrected });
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
        before === null
          ? "Corrections are read as a new request. The original stays as it came in."
          : "Your changes from before are still here. They are read as a new request. The original stays as it came in."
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
        defaultValue={before ?? doc.text}
        onInput={({ currentTarget: { value } }) => {
          const differs = value !== doc.text;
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
