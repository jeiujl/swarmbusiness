"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Dialog, Field, Notice, Textarea, TextInput, toast } from "@/components/ui";
import { ApiError, sendQuote, useApiStatus } from "@/lib/api-client";
import { copyQuoteForEmail, downloadQuoteEmail } from "@/lib/export/downloads";
import { quoteFileName } from "@/lib/export/filenames";
import { emailSubject, quoteMessage } from "@/lib/export/quote-email";
import { useBook, useDesk } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { giveNumber, isWithCustomer, markSent, needsItAgain, recordEmail, useRequest } from "./actions";
import { askWhenBack } from "./went-out";

const ADDRESS = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const addresses = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

/** Whoever wrote the request, else the person named on it, else the first contact on the account. */
function useRecipient(quote: Quote): string {
  const book = useBook();
  const from = useRequest(quote)?.from?.email;
  const contacts = (quote.customer.id && book.customer(quote.customer.id)?.contacts) || [];
  return from ?? (contacts.find(({ name }) => name === quote.contact) ?? contacts[0])?.email ?? "";
}

export function EmailDialog({ quote, open, onClose }: { quote: Quote; open: boolean; onClose: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      width="md"
      title={`Email quote ${quote.id}`}
      description="The quote goes below your message as a table, and as a PDF attached to it."
    >
      <EmailForm quote={quote} onClose={onClose} />
    </Dialog>
  );
}

function EmailForm({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  const brand = useDesk((s) => s.brand);
  const { email: canSend } = useApiStatus().features;
  const recipient = useRecipient(quote);
  const [to, setTo] = useState(recipient);
  const [subject, setSubject] = useState(() => emailSubject(quote));
  const [text, setText] = useState(() => quoteMessage(quote, brand));
  const [busy, setBusy] = useState<"send" | "draft" | null>(null);
  const [failure, setFailure] = useState<ApiError | null>(null);
  /** The number the customer knows the quote by, also after it got another one here. */
  const [known] = useState(() => (isWithCustomer(quote) ? quote.id : null));

  const list = addresses(to);
  const wrong = list.find((address) => !ADDRESS.test(address));

  async function send(sent = quote, mail = { to: list, subject, text }) {
    setBusy("send");
    setFailure(null);
    try {
      await sendQuote(sent, mail);
      recordEmail(sent, list);
      onClose();
    } catch (error) {
      setFailure(
        error instanceof ApiError
          ? error
          : new ApiError("The server did not answer. Check the connection and try again."),
      );
      setBusy(null);
    }
  }

  /** The number in the subject and in the message goes along. */
  function sendAs(nextId: string) {
    const moved = giveNumber(quote, nextId);
    const mail = {
      to: list,
      subject: subject.replaceAll(quote.id, moved.id),
      text: text.replaceAll(quote.id, moved.id),
    };
    setSubject(mail.subject);
    setText(mail.text);
    void send(moved, mail);
  }

  async function draft() {
    setBusy("draft");
    const made = await downloadQuoteEmail(quote, brand, { to: list, subject, text });
    setBusy(null);
    if (!made) return;
    onClose();
    const clear = toast({
      title: "Draft saved",
      body: `Open ${quoteFileName(quote, "eml")}, look it over and send it.`,
      action: { label: "Mark as sent", run: () => markSent([quote]) },
    });
    askWhenBack(quote, clear);
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void (canSend ? send() : draft());
      }}
    >
      <Field
        label="To"
        error={wrong ? `${wrong} is not a complete email address.` : undefined}
        hint={recipient ? undefined : "No address came with this request."}
      >
        {(id, aria) => (
          <TextInput id={id} {...aria} value={to} autoComplete="off" onChange={(e) => setTo(e.target.value)} />
        )}
      </Field>
      <Field label="Subject">
        {(id) => <TextInput id={id} value={subject} autoComplete="off" onChange={(e) => setSubject(e.target.value)} />}
      </Field>
      <Field label="Message">
        {(id) => <Textarea id={id} rows={12} value={text} onChange={(e) => setText(e.target.value)} />}
      </Field>
      {failure ? (
        <Notice
          tone="stop"
          live
          title={failure.nextId ? "Somebody else has this number" : "The email was not sent"}
          action={
            failure.nextId ? (
              <Button size="sm" onClick={() => sendAs(failure.nextId!)}>
                {known ? "Renumber and send it again" : "Renumber and send"}
              </Button>
            ) : undefined
          }
        >
          {[failure.message, failure.nextId && known && needsItAgain(quote, known)].filter(Boolean).join(" ")}
        </Notice>
      ) : null}
      {canSend ? null : (
        <p className="text-small text-pretty text-ink-2">
          The draft is a file that opens in Outlook, ready to send. Some mail programs show it as a finished
          message instead. For those, and for webmail,{" "}
          <button
            type="button"
            className="font-medium text-carbon hover:underline"
            onClick={() => {
              void copyQuoteForEmail(quote, brand);
              askWhenBack(quote, onClose);
            }}
          >
            copy the quote
          </button>{" "}
          and paste it into a new email. To send from here, set up email in{" "}
          <Link href="/connections" className="font-medium text-carbon hover:underline">
            Connections
          </Link>
          .
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        {canSend ? (
          <>
            <Button busy={busy === "draft"} onClick={() => void draft()}>
              Save as a draft
            </Button>
            <Button type="submit" variant="primary" busy={busy === "send"} disabled={list.length === 0 || wrong != null}>
              Send
            </Button>
          </>
        ) : (
          <Button type="submit" variant="primary" busy={busy === "draft"} disabled={wrong != null}>
            Save the draft
          </Button>
        )}
      </div>
    </form>
  );
}
