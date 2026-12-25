"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Button, Dialog } from "@/components/ui";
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

  const readAgain = () => {
    const text = field.current!.value;
    if (text.trim() === "") return field.current!.focus();
    // Who sent it and when still hold, so the account and "by Thursday" do too.
    const corrected = { id: `paste-${Date.now()}`, origin: "paste" as const, attachment: undefined, text };
    useDesk.getState().open({ ...doc, ...corrected });
    onClose();
    router.push("/");
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      width="lg"
      title="Edit the text"
      description="Corrections are read as a new request. The original stays as it came in."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={readAgain}>
            Read it again
          </Button>
        </>
      }
    >
      <textarea
        ref={field}
        aria-label="Text of the request"
        data-autofocus
        spellCheck={false}
        defaultValue={doc.text}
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
