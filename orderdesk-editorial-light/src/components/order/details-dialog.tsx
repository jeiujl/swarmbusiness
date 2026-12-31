"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button, Dialog, Field, Radio, Textarea, TextInput, toast, useThrowAway } from "@/components/ui";
import { closeDialog } from "@/components/workbench/bench";
import { BRANCH_BY_ID } from "@/data/company";
import { draftOf, headerAsRead } from "@/lib/desk";
import { isoDay, money, weekdayDate } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import {
  changeTo,
  contactOf,
  detailsIn,
  WAY_LABEL,
  wayDetails,
  wayOf,
  type Detail,
  type DetailsChange,
  type Way,
} from "@/lib/order-details";
import { openOrder, undoable, useDesk, type OpenOrder } from "@/lib/store";
import type { OrderHeader, SourceDoc, Span } from "@/lib/types";
import { billNote, dayNote, wayHint } from "./details";
import { TextButton } from "./issue-frame";

const WORDS = ["needBy", "shipTo", "po", "job", "contact", "company"] as const;
type Words = (typeof WORDS)[number];
type Draft = Record<Words, string> & { way: Way };

const WAYS: Way[] = ["truck", "courier", "will-call"];

/** What the fields hold for a header. An empty field is nothing said. */
function draftFrom(header: OrderHeader, doc: SourceDoc): Draft {
  const { needBy, shipTo, po, job, company } = detailsIn(header);
  const said = { needBy, shipTo, po, job, company, contact: contactOf(header, doc) };
  return { way: wayOf(header), ...(Object.fromEntries(WORDS.map((field) => [field, said[field] ?? ""])) as Record<Words, string>) };
}

/** Only what somebody changed in the fields, so what they left alone stays as the customer wrote it. */
function changesIn(before: Draft, now: Draft): DetailsChange {
  const words = WORDS.filter((field) => now[field].trim() !== before[field].trim()).map((field) => [field, now[field].trim() || null]);
  return { ...(now.way !== before.way && wayDetails(now.way)), ...Object.fromEntries(words) };
}

/** What is told on the phone or at the counter: how the order goes, when, where to, and whose it is. */
export function DetailsDialog({ open, focus = "delivery" }: { open: OpenOrder; /** The field that gets the cursor. */ focus?: Detail }) {
  const { doc, result, order, work } = open;
  const id = useId();
  const now = useNow();
  const form = useRef<HTMLFormElement>(null);
  const read = headerAsRead(open);
  const theirs = draftFrom(read, doc);
  const [start] = useState(() => draftFrom(result.header, doc));
  const [draft, setDraft] = useState(start);
  const [dayIsWrong, setDayIsWrong] = useState<string | null>(null);

  const changes = changesIn(start, draft);
  const changed = Object.keys(changes).length > 0;
  const set = (change: Partial<Draft>) => {
    setDraft({ ...draft, ...change });
    leaving.forget();
  };
  const leaving = useThrowAway({
    changed,
    onThrowAway: closeDialog,
    onKeep: () => form.current!.querySelector<HTMLElement>("[data-autofocus]")!.focus(),
  });

  // Names change nothing about the bill or the days. Neither does a year that is still being typed.
  const { way } = draft;
  const needBy = draft.needBy === "" || draft.needBy >= "2000" ? draft.needBy : start.needBy;
  const [before, after] = useMemo(() => {
    const goes = { ...work.details, ...(way !== start.way && wayDetails(way)), ...(needBy !== start.needBy && { needBy: needBy || null }) };
    return [draftOf(open, work.details), draftOf(open, changeTo(read, goes))];
  }, [open, read, work.details, start, way, needBy]);

  const picksUp = way === "will-call";
  const own = order.customer?.address.join(", ");

  const save = () => {
    const day = form.current!.querySelector<HTMLInputElement>("input[type=date]")!;
    const isOver = draft.needBy !== "" && draft.needBy !== start.needBy && draft.needBy < isoDay(now ?? new Date());
    const wrong = day.validity.badInput ? "Finish the date, or clear it." : isOver ? "That day has passed. Pick a later one." : null;
    setDayIsWrong(wrong);
    if (wrong) return day.focus();
    closeDialog();
    if (!changed) return;
    const undo = undoable([doc.id], () => useDesk.getState().setDetails(doc.id, changes));
    const total = openOrder(useDesk.getState(), doc.id)?.order.totals.total;
    toast({
      title: "Order details changed",
      body: total !== undefined && total !== order.totals.total ? `The total is ${money(total)} now.` : undefined,
      action: { label: "Undo", run: undo },
    });
  };

  const wordsOf = (span: Span | null | undefined) => (span ? doc.text.slice(span.start, span.end) : null);
  const saidBefore: Record<Words, () => string> = {
    needBy: () => [wordsOf(read.needBy?.span)].map((by) => (by ? `They wrote “${by}”, ${weekdayDate(theirs.needBy)}.` : `It was ${weekdayDate(theirs.needBy)}.`))[0],
    contact: () => `The request is from ${theirs.contact}.`,
    ...(Object.fromEntries((["shipTo", "po", "job", "company"] as const).map((field) => [field, () => `They wrote “${theirs[field]}”.`])) as Record<"shipTo" | "po" | "job" | "company", () => string>),
  };
  /** What the request says, where the field says something else, and the way back to it. */
  const wrote = (field: Words, label: string) =>
    theirs[field] !== "" && draft[field].trim() !== theirs[field] ? (
      <>
        {saidBefore[field]()}{" "}
        <TextButton label={`Put back the ${label} from the request`} onClick={() => set({ [field]: theirs[field] })}>
          Put it back
        </TextButton>
      </>
    ) : null;
  const words = (field: "po" | "job" | "contact" | "company", label: string, hint?: ReactNode) => (
    <Field label={label} hint={wrote(field, label) ?? hint}>
      {(fieldId, aria) => (
        <TextInput
          id={fieldId}
          {...aria}
          autoComplete="off"
          maxLength={80}
          data-autofocus={focus === field || undefined}
          value={draft[field]}
          onChange={(event) => set({ [field]: event.target.value })}
        />
      )}
    </Field>
  );
  const rushWords = wordsOf(read.rush?.span);

  return (
    <Dialog
      open
      onClose={closeDialog}
      onLeave={leaving.onLeave}
      width="md"
      title="Order details"
      description="For what they tell you and did not write. What you leave alone stays as it was read."
      footer={leaving.footer(
        <>
          <Button onClick={leaving.ask}>Cancel</Button>
          <Button type="submit" form={id} variant="primary">
            Save details
          </Button>
        </>,
      )}
    >
      <form
        ref={form}
        id={id}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
          event.preventDefault();
          save();
        }}
      >
        <fieldset>
          <legend className="text-small font-medium">Delivery</legend>
          <div className="mt-2 flex flex-col gap-2.5 touch:gap-0">
            {WAYS.map((one) => (
              <Radio
                key={one}
                name={`${id}-way`}
                data-autofocus={(focus === "delivery" || focus === "rush") && one === start.way ? true : undefined}
                checked={way === one}
                onChange={() => set({ way: one })}
                label={WAY_LABEL[one]}
                hint={`${wayHint(one, order, BRANCH_BY_ID[order.branch].city)}${one === "courier" && rushWords ? `. They wrote “${rushWords}”` : ""}`}
              />
            ))}
          </div>
          <p aria-live="polite" className="mt-3 text-pretty text-ink-2 max-sm:min-h-10">
            {order.totals.lines === 0
              ? "Nothing on the order has a price yet."
              : (billNote(before, after) ?? `The total is ${money(after.order.totals.total)}.`)}
          </p>
        </fieldset>
        <div className="grid grid-cols-2 items-start gap-x-4 gap-y-4 max-sm:grid-cols-1">
          <Field
            label="Need by"
            error={dayIsWrong}
            hint={
              <>
                {dayNote(before.order, after.order)} {wrote("needBy", "day")}
              </>
            }
          >
            {(fieldId, aria) => (
              <TextInput
                id={fieldId}
                {...aria}
                type="date"
                data-autofocus={focus === "needBy" || undefined}
                value={draft.needBy}
                onChange={(event) => {
                  set({ needBy: event.target.value });
                  setDayIsWrong(null);
                }}
              />
            )}
          </Field>
          <Field
            label="Ship to"
            hint={
              picksUp
                ? "They pick it up, so nothing is shipped."
                : (wrote("shipTo", "address") ??
                  (own ? `Empty means their own address, ${own}.` : "We have no address for them."))
            }
          >
            {(fieldId, aria) => (
              <Textarea
                id={fieldId}
                {...aria}
                rows={2}
                maxLength={200}
                disabled={picksUp}
                data-autofocus={focus === "shipTo" || undefined}
                value={draft.shipTo}
                onChange={(event) => set({ shipTo: event.target.value })}
              />
            )}
          </Field>
          {words("po", "PO")}
          {words("job", "Job")}
          {words("contact", "Contact")}
          {order.customer ? null : words("company", "Company", "Goes on the quote. Without it, the quote says “Counter sale”.")}
        </div>
      </form>
    </Dialog>
  );
}
