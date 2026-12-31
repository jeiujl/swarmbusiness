"use client";

import { Copy, Mail } from "lucide-react";
import { useCallback, useState } from "react";
import { Button, buttonClass, Dialog, Field, Textarea } from "@/components/ui";
import { closeDialog } from "@/components/workbench/bench";
import { copyText } from "@/components/workbench/copy";
import { calledOffIn } from "@/lib/called-off";
import { useDesk, useMe, type OpenOrder } from "@/lib/store";
import type { LineView } from "./line-view";
import { writeReply, writerOf } from "./reply";

/** A message back to whoever wrote, ready to go out from the person's own mail or phone. */
export function ReplyDialog({
  open,
  lines,
  asked,
  answer,
}: {
  open: OpenOrder;
  lines: LineView[];
  /** A question of theirs that this answers, and the answer as far as we have it. */
  asked?: string;
  answer?: string | null;
}) {
  const { doc } = open;
  const me = useMe();
  const brand = useDesk((s) => s.brand);
  const off = calledOffIn(open);
  const [{ subject, body, at }] = useState(() =>
    writeReply({ doc, writer: writerOf(open), lines, me: me.name, brand, asked, answer, off }),
  );
  const [message, setMessage] = useState(body);
  // The keyboard starts where the answer goes.
  const placeCursor = useCallback(
    (field: HTMLTextAreaElement | null) => {
      if (at !== null) field?.setSelectionRange(at, at);
    },
    [at],
  );
  const texted = doc.channel === "text";
  const address = texted ? null : doc.from?.email;

  const copy = async () => {
    if (await copyText(message)) closeDialog();
  };

  return (
    <Dialog
      open
      onClose={closeDialog}
      width="md"
      title={doc.from ? `Write to ${doc.from.name}` : "Write back"}
      description={
        asked
          ? answer
            ? "Their question, with what their account shows."
            : "Write your answer under their question."
          : lines.length > 0
            ? "Every open question on this order, in one message."
            : off
              ? "They call an order off. Look it up before you promise anything."
              : "We could not tell which part they want, so this asks."
      }
      footer={
        <>
          {address ? (
            <a
              href={`mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`}
              className={buttonClass()}
            >
              <Mail aria-hidden="true" className="size-4" />
              Open in your mail
            </a>
          ) : null}
          <Button variant="primary" icon={<Copy className="size-4" />} onClick={copy}>
            Copy the message
          </Button>
        </>
      }
    >
      <Field
        label="Message"
        hint={`Send it from your own ${texted ? "phone" : "mail"}. Nothing leaves OrderDesk from here.`}
      >
        {(id, aria) => (
          <Textarea
            id={id}
            {...aria}
            ref={placeCursor}
            rows={Math.min(16, Math.max(10, body.split("\n").length + 2))}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
        )}
      </Field>
    </Dialog>
  );
}
