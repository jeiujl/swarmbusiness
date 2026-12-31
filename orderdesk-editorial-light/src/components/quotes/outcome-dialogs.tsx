"use client";

import { useRef, useState } from "react";
import { Button, Dialog, Field, Reasons, TextInput } from "@/components/ui";
import { orderPo } from "@/lib/export/acceptance";
import { LOST_REASONS, OTHER_REASON } from "@/lib/export/lost";
import { money } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { markLost, markWon } from "./actions";

interface OutcomeProps {
  quote: Quote;
  open: boolean;
  onClose: () => void;
}

interface WonProps extends OutcomeProps {
  /** The number they gave with their yes, if we have read it already. */
  po?: string;
  onWon?: (po: string) => void;
}

/** Asks for the one thing the ERP needs and the request often left out: the PO number. */
export function WonDialog({ quote, open, onClose, ...given }: WonProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`${quote.customer.name} said yes`}
      description={`Quote ${quote.id}, ${money(quote.totals.total)}. The PO number goes into the ERP file.`}
    >
      <WonForm quote={quote} onClose={onClose} {...given} />
    </Dialog>
  );
}

function WonForm({ quote, onClose, po: given, onWon = (po) => markWon(quote, po) }: Omit<WonProps, "open">) {
  const [po, setPo] = useState(given ?? orderPo(quote) ?? "");
  const insists = quote.notices.some((notice) => notice.kind === "po-required");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onWon(po);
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

const REASONS = [...LOST_REASONS, { value: OTHER_REASON }];

/** said is what they wrote about it, where that is known. */
export function LostDialog({ quote, open, onClose, said }: OutcomeProps & { said?: string }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Why did we lose ${quote.id}?`}
      description="The reasons add up in the desk summary."
    >
      <LostForm quote={quote} onClose={onClose} said={said} />
    </Dialog>
  );
}

function LostForm({ quote, onClose, said = "" }: Omit<OutcomeProps, "open"> & { said?: string }) {
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState(said);
  const [tried, setTried] = useState(false);
  const firstReason = useRef<HTMLInputElement>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (reason === null) return firstReason.current!.focus();
        markLost(quote, [reason, detail.trim()].filter(Boolean).join(": "));
        onClose();
      }}
    >
      <Reasons
        ref={firstReason}
        legend="Reason"
        hideLegend
        options={REASONS}
        value={reason}
        onChange={setReason}
        error={tried && reason === null ? `Choose what comes closest. “${OTHER_REASON}” will do.` : undefined}
      />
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
