"use client";

import { useRef, useState } from "react";
import { Button, Dialog, Field, Notice, Reasons, TextInput } from "@/components/ui";
import { orderPo } from "@/lib/export/acceptance";
import { LOST_REASONS, OTHER_REASON } from "@/lib/export/lost";
import { nameOnPaper } from "@/lib/export/ship-to";
import { money } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { reasonFor, versionNamed } from "@/lib/quote-answer";
import { docOf, useDesk, useVersions } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { earlierMeant, stillHave } from "@/lib/versions";
import { markLost, markWon, type SaidIn } from "./actions";

interface OutcomeProps {
  quote: Quote;
  open: boolean;
  onClose: () => void;
  /** The message that says so, where there is one. */
  by?: SaidIn;
  /** Runs once it is on file. */
  onDone?: () => void;
}

interface WonProps extends OutcomeProps {
  /** The number they gave with their yes, if we have read it already. */
  po?: string;
}

/** Asks for the one thing the ERP needs and the request often left out: the PO number. */
export function WonDialog({ quote, open, onClose, ...given }: WonProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`${nameOnPaper(quote)} said yes`}
      description={`Quote ${quote.id}, ${money(quote.totals.total)}. The PO number goes into the ERP file.`}
    >
      <WonForm quote={quote} onClose={onClose} {...given} />
    </Dialog>
  );
}

function WonForm({ quote, onClose, by, onDone, po: given }: Omit<WonProps, "open">) {
  const [po, setPo] = useState(given ?? orderPo(quote) ?? "");
  const insists = quote.notices.some((notice) => notice.kind === "po-required");
  const now = useNow();
  const versions = useVersions(quote);
  const doc = useDesk((s) => (by ? docOf(s, by.docId) : null));
  // A yes with a change in it came before the revision that was made of it.
  const wrote = doc && by?.answer.kind !== "changes" ? doc.receivedAt : null;
  const theyHave =
    stillHave(versions, now ?? new Date(quote.createdAt)) ?? (doc && earlierMeant(versions, { named: versionNamed(doc), wrote }));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        markWon(quote, po, by);
        onClose();
        onDone?.();
      }}
    >
      {theyHave ? (
        <Notice tone="check" title="Check which one they said yes to" className="mb-5">
          {theyHave} This files the order for {`revision\u00a0${quote.revision}`}, {money(quote.totals.total)}.
        </Notice>
      ) : null}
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

export function LostDialog({ quote, open, onClose, ...given }: OutcomeProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Why did we lose ${quote.id}?`}
      description="The reasons add up in the desk summary."
    >
      <LostForm quote={quote} onClose={onClose} {...given} />
    </Dialog>
  );
}

/** What their own words say about it. Nothing is chosen for anybody where they do not say why. */
function reasonIn(said: string): string | null {
  const reason = said && reasonFor(said);
  return reason && reason !== OTHER_REASON ? reason : null;
}

function LostForm({ quote, onClose, by, onDone }: Omit<OutcomeProps, "open">) {
  const said = by && by.answer.kind === "no" ? by.answer.words : "";
  const [reason, setReason] = useState(() => reasonIn(said));
  const [detail, setDetail] = useState(said);
  const [tried, setTried] = useState(false);
  const firstReason = useRef<HTMLInputElement>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (reason === null) return firstReason.current!.focus();
        markLost(quote, [reason, detail.trim()].filter(Boolean).join(": "), by);
        onClose();
        onDone?.();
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
