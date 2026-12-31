"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { useSettling } from "@/lib/settling";
import { useDesk } from "@/lib/store";
import type { SourceDoc } from "@/lib/types";

/** Corrects what was scanned or typed wrong, and reads it again as a request of its own. */
export function EditTextDialog({
  doc,
  open,
  onClose,
}: {
  doc: SourceDoc;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const field = useRef<HTMLTextAreaElement>(null);
  const [changed, setChanged] = useState(false);
  const [asked, setAsked] = useState(false);
  const settling = useSettling(asked);

  const close = () => {
    setChanged(false);
    setAsked(false);
    onClose();
  };
  const keepEditing = () => {
    setAsked(false);
    field.current!.focus();
  };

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
      open={open}
      onClose={close}
      onLeave={changed ? () => (asked ? keepEditing() : setAsked(true)) : undefined}
      width="lg"
      title="Edit the text"
      description="Corrections are read as a new request. The original stays as it came in."
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2" {...settling}>
          {asked ? (
            <>
              <p role="alert" className="mr-auto font-medium">
                Throw away your changes?
              </p>
              <Button onClick={close}>Throw them away</Button>
              <Button variant="primary" autoFocus onClick={keepEditing}>
                Keep editing
              </Button>
            </>
          ) : (
            <>
              <Button onClick={changed ? () => setAsked(true) : close}>Cancel</Button>
              <Button variant="primary" onClick={readAgain}>
                Read it again
              </Button>
            </>
          )}
        </div>
      }
    >
      <textarea
        ref={field}
        aria-label="Text of the request"
        data-autofocus
        spellCheck={false}
        defaultValue={doc.text}
        onInput={(event) => {
          setChanged(event.currentTarget.value !== doc.text);
          setAsked(false);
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
