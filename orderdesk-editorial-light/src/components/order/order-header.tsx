"use client";

import clsx from "clsx";
import { Ellipsis, Eye, EyeOff, History, PencilLine, Reply, RotateCcw, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button, Fact, Facts, KeyHint, Menu, toast } from "@/components/ui";
import { editDetails, selectFact, stayInHeader, turnTo, useBench, writeBack } from "@/components/workbench/bench";
import type { FactId } from "@/components/workbench/marks";
import { BRANCH_BY_ID } from "@/data/company";
import { dayLabel, daysBetween, plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { pricingLabel } from "@/lib/labels";
import { outcomeOf } from "@/lib/named-quote";
import { contactOf, hasPassed, isByHand, lacksAddress, WAY_LABEL, wayOf, type Detail } from "@/lib/order-details";
import { allQuotes, openOrder, undoable, useDesk, useMe, useQuote, workOf, type OpenOrder } from "@/lib/store";
import { AccountPicker } from "./account-picker";
import { useOutcome } from "./answer";
import { GUTTER, TextButton } from "./issue-frame";
import { linesOf } from "./line-view";
import { NamedQuote, useHasPage, useNamedQuotes } from "./named-quote";
import { somethingToAsk } from "./reply";

const VALUE = clsx(
  "relative -mx-1 rounded-tag px-1 text-left underline decoration-line-2 underline-offset-4 transition-colors hover:decoration-ink",
  "touch:after:absolute touch:after:-inset-x-1 touch:after:-inset-y-2.5",
);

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
      className={clsx(VALUE, lit && "bg-carbon-wash decoration-carbon")}
    >
      {children}
    </button>
  );
}

/** "today", "in 4 days", "20 days ago", "22 months ago" */
function awayLabel(date: string, now: Date): string {
  const days = daysBetween(now, date);
  if (Math.abs(days) <= 1) return days === 0 ? "today" : days === 1 ? "tomorrow" : "yesterday";
  const away = Math.abs(days);
  const long = away < 60 ? plural(away, "day") : plural(Math.round(away / 30.4), "month");
  return days > 0 ? `in ${long}` : `${long} ago`;
}

/** "Tue, Dec 29, in 4 days", "Mar 4, 2025, 22 months ago" */
const whenLabel = (date: string, now: Date): string => `${dayLabel(date, now)}, ${awayLabel(date, now)}`;

/** On a phone it stands with the account, where the facts leave no room beside them. */
const EditDetails = ({ className }: { className: string }) => (
  <Button
    size="sm"
    variant="quiet"
    data-edit-details=""
    icon={<PencilLine className="size-3.5" />}
    onClick={() => editDetails()}
    className={className}
  >
    Edit details
  </Button>
);

/** can: nothing on the order can be set while it is being read, or once it is filed. What goes away then keeps its room. */
function HeaderFacts({ open: { doc, result, work }, can }: { open: OpenOrder; can: boolean }) {
  const now = useNow();
  const me = useMe();
  const { header } = result;
  const { po, job, needBy, rush, shipTo, noSubs } = header;
  const way = wayOf(header);
  const who = work.detailsBy && work.detailsBy !== me.name ? work.detailsBy.split(" ")[0] : "you";
  const byHand = (...fields: Detail[]) =>
    fields.some((field) => isByHand(header, field)) ? <span className="text-ink-3">, set by {who}</span> : null;
  /** Null when nobody said anything about it. */
  const show = (field: FactId & Detail, found: { value: string; span: unknown } | null, text = found?.value) => {
    if (found?.span) return <Found factId={field}>{text}</Found>;
    return found || isByHand(header, field) ? (
      <>
        {found ? text : "None"}
        {byHand(field)}
      </>
    ) : null;
  };
  const [forJob, shipsTo] = [show("job", job), way === "will-call" && isByHand(header, "delivery") ? null : show("shipTo", shipTo)];
  return (
    <div className="mt-4 flex items-end gap-x-4">
      <Facts className="min-w-0 flex-1 gap-x-6!">
        <Fact label="Contact">
          {contactOf(header, doc) ?? (isByHand(header, "contact") ? "None" : null)}
          {byHand("contact")}
        </Fact>
        <Fact label="PO">{show("po", po)}</Fact>
        {forJob ? <Fact label="Job">{forJob}</Fact> : null}
        <Fact label="Need by">
          {show("needBy", needBy, needBy && now ? whenLabel(needBy.value, now) : undefined) ?? "Not said"}
        </Fact>
        {rush?.span ? <Fact label="Rush">{show("rush", rush)}</Fact> : null}
        <Fact label="Delivery">
          {can ? (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`${WAY_LABEL[way]}, change the delivery`}
              onClick={() => editDetails("delivery")}
              className={VALUE}
            >
              {WAY_LABEL[way]}
            </button>
          ) : (
            WAY_LABEL[way]
          )}
          {byHand("delivery", "rush")}
        </Fact>
        {shipsTo ? <Fact label="Ship to">{shipsTo}</Fact> : null}
        {noSubs ? <Fact label="Substitutes">Not wanted</Fact> : null}
      </Facts>
      <EditDetails className={clsx("-mr-2.5 max-sm:hidden", !can && "invisible")} />
    </div>
  );
}

/** Something to know about the whole order. */
function Notice({ icon: Icon = TriangleAlert, tone = "text-check", children }: { icon?: LucideIcon; tone?: string; children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <Icon aria-hidden="true" className={clsx("mt-0.5 size-4 shrink-0", tone)} />
      <span className="min-w-0 text-pretty">{children}</span>
    </li>
  );
}

export function setAsideWithUndo(docId: string) {
  const state = useDesk.getState();
  const open = openOrder(state, docId);
  const undo = undoable([docId], () => state.setAside([docId], true));
  toast({
    title: (open && outcomeOf(open, allQuotes(state))) ?? "Set aside as not a request",
    body: "It is out of the queue. You can still find it in the inbox.",
    action: { label: "Undo", run: undo },
  });
}

function leaveDateOut(docId: string) {
  const undo = undoable([docId], () => useDesk.getState().setDetails(docId, { needBy: null }));
  stayInHeader();
  toast({ title: "The date is off the order", action: { label: "Undo", run: undo } });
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

/** Skip, the account and its menu, or the number of the quote: whatever stands there, it is as high. */
const CONTROLS = "flex min-h-9 items-center max-sm:mt-1 touch:min-h-10";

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
  const { customer, branch, notices } = order;
  const { header } = result;
  const can = !revealing && !locked;
  const named = useNamedQuotes(open);
  const outcome = useOutcome(open);
  const isAside = !useHasPage(open) && work.setAside;
  const quote = useQuote(work.quoteId);
  const now = useNow();
  const nowhere = !revealing && lacksAddress(header, order);
  // A quote that went out in time has nothing to ask about its day afterwards.
  const looked = locked && quote ? new Date(quote.createdAt) : now;
  const passed = !revealing && looked && header.needBy && hasPassed(header.needBy.value, looked) ? header.needBy.value : null;
  const city = BRANCH_BY_ID[branch].city;
  const by = header.customerMatchedBy;
  const how =
    work.customerId !== undefined ? "Chosen by hand" : by ? `Found by ${by[0].toLowerCase()}${by.slice(1)}` : null;
  const isRevision = quote !== null && (!locked || quote.revision > 1);
  /** Keeps its room on a filed order, so that nothing moves as it is approved. */
  const answer = (label: string, onClick: () => void) => (
    <span className={clsx("mr-3 inline-block", !can && "invisible")}>
      <TextButton onClick={onClick}>{label}</TextButton>
    </span>
  );

  return (
    <header className={clsx("pt-4 pb-4 print:break-inside-avoid", GUTTER)}>
      {/* The buttons share a row with the name, and on a phone go under the terms. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 max-sm:grid-cols-1">
        <h2 className="text-heading font-semibold text-balance">{customer?.name ?? header.company ?? "No account"}</h2>
        <p className="col-span-full row-start-2 text-pretty text-ink-2">
          {/* Their company heads the page, so the line below has to say that it has no account. */}
          {!customer && header.company ? `No account. ${pricingLabel(null)}` : pricingLabel(customer)}, from {city}.{customer && how ? <span className="text-ink-3"> {how}.</span> : null}
        </p>
        {revealing ? (
          <div className={CONTROLS}>
            <Button size="sm" onClick={() => useDesk.getState().skip()}>
              Skip
              <KeyHint keys="." />
            </Button>
          </div>
        ) : locked ? (
          <p className={clsx(CONTROLS, "text-ink-3")}>Filed as {work.quoteId}</p>
        ) : (
          // Without a border around it, the words of the button stand under the name.
          <div className={clsx(CONTROLS, "gap-1", customer && "max-sm:-ml-2.5")}>
            <AccountPicker docId={doc.id} customer={customer} />
            <EditDetails className="sm:hidden" />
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
                work.setAside
                  ? {
                      label: "Put it back",
                      hint: "Into the queue again",
                      icon: <Eye className="size-4" />,
                      onSelect: () => useDesk.getState().setAside([doc.id], false),
                    }
                  : {
                      label: "Not a request",
                      hint: "Takes it out of the queue",
                      icon: <EyeOff className="size-4" />,
                      onSelect: () => setAsideWithUndo(doc.id),
                    },
              ]}
            />
          </div>
        )}
      </div>
      <HeaderFacts open={open} can={can} />
      {notices.length > 0 || isAside || named.length > 0 || nowhere || passed || isRevision ? (
        <ul className="mt-4 flex flex-col gap-1.5">
          {isAside ? (
            <li className="flex gap-2 text-ink-2">
              <EyeOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span data-outcome="" tabIndex={-1} className="rounded-tag">
                {outcome ?? "Set aside as not a request"}.{" "}
                <TextButton onClick={() => useDesk.getState().setAside([doc.id], false)}>Put it back</TextButton>
              </span>
            </li>
          ) : null}
          {named.map((answer) => (
            <NamedQuote key={answer.quote.id} answer={answer} open={open} />
          ))}
          {isRevision ? (
            <Notice icon={History} tone="text-ink-2">
              {locked
                ? `Revision ${quote.revision} of ${quote.id}. The one before it stays on file.`
                : `Revising ${quote.id}. Approving files revision ${quote.revision + 1}.`}
            </Notice>
          ) : null}
          {notices.map(({ kind, note }) => (
            <Notice key={kind}>
              {note} {kind === "po-required" ? answer("Add the PO", () => editDetails("po")) : null}
            </Notice>
          ))}
          {passed ? (
            <Notice>
              They needed it by {dayLabel(passed, now!)}. That was {awayLabel(passed, now!)}.{" "}
              {answer("Leave the date out", () => leaveDateOut(doc.id))} {answer("Set another day", () => editDetails("needBy"))}
            </Notice>
          ) : null}
          {nowhere ? (
            <Notice>
              It goes out {wayOf(header) === "courier" ? "by courier" : "on our truck"} and we have no address for them.{" "}
              {answer("Add the address", () => editDetails("shipTo"))}
            </Notice>
          ) : null}
        </ul>
      ) : null}
    </header>
  );
}
