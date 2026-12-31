"use client";

import clsx from "clsx";
import { Ellipsis, EyeOff, Reply, RotateCcw, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button, Fact, Facts, KeyHint, Menu, toast } from "@/components/ui";
import { selectFact, turnTo, useBench, writeBack } from "@/components/workbench/bench";
import type { FactId } from "@/components/workbench/marks";
import { BRANCH_BY_ID } from "@/data/company";
import { TIER_LABEL } from "@/data/categories";
import { daysBetween, plural, weekdayDate } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { undoable, useDesk, workOf, type OpenOrder } from "@/lib/store";
import { AccountPicker } from "./account-picker";
import { GUTTER, TextButton } from "./issue-frame";
import { linesOf } from "./line-view";
import { NamedQuote, useNamedQuote } from "./named-quote";
import { somethingToAsk } from "./reply";

/** A value with its words in the document. Pressing it lights them up. */
function Found({ factId, children }: { factId: FactId; children: ReactNode }) {
  const lit = useBench((s) => s.factId === factId);
  return (
    <button
      type="button"
      data-fact={factId}
      aria-pressed={lit}
      onClick={() => {
        turnTo("document");
        selectFact(factId);
      }}
      className={clsx(
        "relative -mx-1 rounded-tag px-1 text-left underline decoration-line-2 underline-offset-4 transition-colors hover:decoration-ink",
        "touch:after:absolute touch:after:-inset-x-1 touch:after:-inset-y-2.5",
        lit && "bg-carbon-wash decoration-carbon",
      )}
    >
      {children}
    </button>
  );
}

/** "Tue, Dec 29, in 4 days" */
function whenLabel(date: string, now: Date): string {
  const days = daysBetween(now, date);
  const when =
    days === 0 ? "today" : days === 1 ? "tomorrow" : days > 1 ? `in ${plural(days, "day")}` : `${plural(-days, "day")} ago`;
  return `${weekdayDate(date)}, ${when}`;
}

function HeaderFacts({ open: { doc, result } }: { open: OpenOrder }) {
  const now = useNow();
  const { contact, po, job, needBy, rush, shipTo, delivery, noSubs } = result.header;
  const show = (factId: FactId, found: { value: string; span: unknown } | null, text = found?.value) =>
    found ? found.span ? <Found factId={factId}>{text}</Found> : text : null;
  return (
    <Facts className="mt-4">
      <Fact label="Contact">{contact ?? doc.from?.name}</Fact>
      <Fact label="PO">{show("po", po)}</Fact>
      {job ? <Fact label="Job">{show("job", job)}</Fact> : null}
      <Fact label="Need by">
        {show("needBy", needBy, needBy && now ? whenLabel(needBy.value, now) : undefined) ?? "Not said"}
      </Fact>
      {rush ? <Fact label="Rush">{show("rush", rush)}</Fact> : null}
      <Fact label="Delivery">{delivery === "will-call" ? "Will call" : "Our truck"}</Fact>
      {shipTo ? <Fact label="Ship to">{show("shipTo", shipTo)}</Fact> : null}
      {noSubs ? <Fact label="Substitutes">Not wanted</Fact> : null}
    </Facts>
  );
}

export function setAsideWithUndo(docId: string) {
  const undo = undoable([docId], () => useDesk.getState().setAside([docId], true));
  toast({
    title: "Set aside as not a request",
    body: "It is out of the queue. You can still find it in the inbox.",
    action: { label: "Undo", run: undo },
  });
}

export function startOverWithUndo(docId: string) {
  const { quoteId } = workOf(useDesk.getState(), docId) ?? {};
  const undo = undoable([docId], () => useDesk.getState().restart(docId));
  toast({
    title: "Started over",
    body: quoteId ? `Every choice is gone. Quote ${quoteId} stays on file until you approve its next revision.` : "Every choice on this order is gone.",
    action: {
      label: "Undo",
      run: () => {
        undo();
        if (useDesk.getState().docId === docId) useDesk.getState().skip();
      },
    },
  });
}

/** Whose order it is, on what terms, and what the request said about the whole of it. */
export function OrderHeader({
  open,
  revealing,
  locked,
}: {
  open: OpenOrder;
  /** The engine's work is still being shown. */
  revealing: boolean;
  /** The quote is filed. */
  locked: boolean;
}) {
  const { doc, result, order, work } = open;
  const { customer, tier, branch, notices } = order;
  const named = useNamedQuote(open);
  const city = BRANCH_BY_ID[branch].city;
  const by = result.header.customerMatchedBy;
  const how =
    work.customerId !== undefined ? "Chosen by hand" : by ? `Found by ${by[0].toLowerCase()}${by.slice(1)}` : null;

  return (
    <header className={clsx("pt-4 pb-4", GUTTER)}>
      {/* The buttons share a row with the name, and on a phone go under the terms. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 max-sm:grid-cols-1">
        <h2 className="text-heading font-semibold text-balance">{customer?.name ?? "No account"}</h2>
        <p className="col-span-full row-start-2 text-pretty text-ink-2">
          {customer ? `${TIER_LABEL[tier]} pricing, ${customer.terms}` : "Counter price, due on receipt"}, from {city}.
          {customer && how ? <span className="text-ink-3"> {how}.</span> : null}
        </p>
        {revealing ? (
          <Button size="sm" className="max-sm:mt-1 max-sm:justify-self-start" onClick={() => useDesk.getState().skip()}>
            Skip
            <KeyHint keys="." />
          </Button>
        ) : locked ? null : (
          // Without a border around it, the words of the button stand under the name.
          <div className={clsx("flex items-center gap-1 max-sm:mt-1", customer && "max-sm:-ml-2.5")}>
            <AccountPicker docId={doc.id} customer={customer} />
            <Menu
              label="More for this order"
              icon={<Ellipsis className="size-4" />}
              items={[
                {
                  label: "Write back",
                  hint: "Every open question, in one message",
                  icon: <Reply className="size-4" />,
                  disabled: !somethingToAsk(linesOf(open)),
                  onSelect: writeBack,
                },
                {
                  label: "Start over",
                  hint: "Drops every choice and reads it again",
                  icon: <RotateCcw className="size-4" />,
                  onSelect: () => startOverWithUndo(doc.id),
                },
                {
                  label: "Not a request",
                  hint: "Takes it out of the queue",
                  icon: <EyeOff className="size-4" />,
                  disabled: work.setAside,
                  onSelect: () => setAsideWithUndo(doc.id),
                },
              ]}
            />
          </div>
        )}
      </div>
      <HeaderFacts open={open} />
      {notices.length > 0 || work.setAside || named ? (
        <ul className="mt-4 flex flex-col gap-1.5">
          {work.setAside ? (
            <li className="flex gap-2 text-ink-2">
              <EyeOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>
                Set aside as not a request.{" "}
                <TextButton onClick={() => useDesk.getState().setAside([doc.id], false)}>Put it back</TextButton>
              </span>
            </li>
          ) : null}
          {named ? <NamedQuote quote={named} open={open} /> : null}
          {notices.map(({ kind, note }) => (
            <li key={kind} className="flex gap-2">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-check" />
              <span className="min-w-0 text-pretty">{note}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </header>
  );
}
