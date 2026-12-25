"use client";

import { useState } from "react";
import { Button, Dialog, Field, Radio, TextInput } from "@/components/ui";
import { orderPo } from "@/lib/export/acceptance";
import { money } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { markLost, markWon } from "./actions";

interface OutcomeProps {
  quote: Quote;
  open: boolean;
  onClose: () => void;
}

/** Asks for the one thing the ERP needs and the request often left out: the PO number. */
export function WonDialog({ quote, open, onClose }: OutcomeProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`${quote.customer.name} said yes`}
      description={`Quote ${quote.id}, ${money(quote.totals.total)}. The PO number goes into the ERP file.`}
    >
      <WonForm quote={quote} onClose={onClose} />
    </Dialog>
  );
}

function WonForm({ quote, onClose }: Omit<OutcomeProps, "open">) {
  const [po, setPo] = useState(orderPo(quote) ?? "");
  const insists = quote.notices.some((notice) => notice.kind === "po-required");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        markWon(quote, po);
        onClose();
      }}
    >
      <Field
        label="PO number"
        hint={
          insists
            ? "This account pays only invoices that carry one."
            : "Leave it empty if they have not given you one."
        }
      >
        {(id, aria) => (
          <TextInput id={id} {...aria} data-autofocus autoComplete="off" value={po} onChange={(e) => setPo(e.target.value)} />
        )}
      </Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary">
          Mark as won
        </Button>
      </div>
    </form>
  );
}

const REASONS = [
  { value: "Price", hint: "Someone else was cheaper" },
  { value: "Too slow", hint: "Someone else answered first" },
  { value: "Stock", hint: "We could not deliver in time" },
  { value: "Job cancelled or on hold" },
  { value: "No answer" },
];

export function LostDialog({ quote, open, onClose }: OutcomeProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Why did we lose ${quote.id}?`}
      description="The reasons add up in the desk summary."
    >
      <LostForm quote={quote} onClose={onClose} />
    </Dialog>
  );
}

function LostForm({ quote, onClose }: Omit<OutcomeProps, "open">) {
  const [reason, setReason] = useState(REASONS[0].value);
  const [detail, setDetail] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        markLost(quote, [reason, detail.trim()].filter(Boolean).join(": "));
        onClose();
      }}
    >
      <fieldset className="flex flex-col gap-2.5 touch:gap-0">
        <legend className="sr-only">Reason</legend>
        {REASONS.map(({ value, hint }) => (
          <Radio
            key={value}
            name="reason"
            label={value}
            hint={hint}
            checked={reason === value}
            onChange={() => setReason(value)}
          />
        ))}
      </fieldset>
      <Field label="In their words" hint="Optional. A price or a name helps next time." className="mt-5">
        {(id, aria) => (
          <TextInput id={id} {...aria} autoComplete="off" value={detail} onChange={(e) => setDetail(e.target.value)} />
        )}
      </Field>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary">
          Mark as lost
        </Button>
      </div>
    </form>
  );
}
