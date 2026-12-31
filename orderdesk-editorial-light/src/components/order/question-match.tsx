"use client";

import clsx from "clsx";
import { Check, PencilLine, Reply, Search, Truck } from "lucide-react";
import { useRef, useState } from "react";
import { Button, ConfidenceBadge, KeyHint, NumberInput } from "@/components/ui";
import { editLine, editText, findSource, writeBack } from "@/components/workbench/bench";
import { unreadRowsIn } from "@/lib/attached";
import { unitMoney } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import { isUnclear, noMatchOf } from "@/lib/no-match";
import { doubtsOn } from "@/lib/order";
import { pastOrders } from "@/lib/repeat";
import { useDesk, useOrder, useQuotes } from "@/lib/store";
import { useTyped } from "@/lib/typed";
import type { Candidate, Issue, Sku } from "@/lib/types";
import { candidatesOn, choicesOn, confirmLine, leaveOff, pickItem } from "./actions";
import { differences } from "./attributes";
import { qtyField } from "./fields";
import { IssueFrame } from "./issue-frame";
import { ItemName } from "./item-name";
import { whatIf, type LineView } from "./line-view";
import { PastOrders } from "./past-orders";
import { writerOf } from "./reply";
import { useMovedOn } from "./use-moved-on";

const band = (confidence: number) =>
  confidence >= 90 ? "high" : confidence >= 70 ? "check" : "low";

/** Items a line might be, with what sets them apart. One click, or its number, picks one. */
export function Candidates({
  view,
  candidates,
  numbered = false,
  onPick,
}: {
  view: LineView;
  candidates: Candidate[];
  /** Shows the number key that picks each one. */
  numbered?: boolean;
  onPick?: () => void;
}) {
  const known = candidates.flatMap((candidate): { candidate: Candidate; sku: Sku }[] => {
    const sku = view.ctx.book.sku(candidate.skuId);
    return sku ? [{ candidate, sku }] : [];
  });
  const apart = differences(known.map(({ sku }) => sku));

  return (
    <ul className="-mx-2 flex flex-col">
      {known.map(({ candidate, sku }, i) => {
        const as = whatIf(view, { skuId: sku.id });
        return (
          <li key={sku.id}>
            <button
              type="button"
              aria-label={`Use ${sku.mpn}, ${Math.round(candidate.confidence)}% match`}
              onClick={() => {
                pickItem(view, sku.id);
                onPick?.();
              }}
              className="flex w-full items-start gap-x-2.5 rounded-control px-2 py-2 text-left transition-colors hover:bg-well"
            >
              {numbered ? <KeyHint keys={String(i + 1)} /> : null}
              <span className="min-w-0 flex-1">
                <ItemName item={sku} wrap />
                <span className="block text-small text-pretty text-ink-2">
                  {apart[i].length > 0 ? (
                    <span className="font-medium text-ink">{apart[i].join(", ")}. </span>
                  ) : null}
                  {candidate.evidence.map((why) => `${why}.`).join(" ")}
                </span>
              </span>
              <span className="flex flex-col items-end gap-0.5 text-small whitespace-nowrap">
                <ConfidenceBadge confidence={candidate.confidence} band={band(candidate.confidence)} />
                <span className={clsx(as.stock!.short > 0 ? "text-check" : "text-ink-2")}>
                  {stockLabel(as.stock!)}, {unitMoney(as.unitPrice)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Whoever wrote it knows. Opens one message with every open question on the order. */
function AskWriter({ n, first = false }: { n: number; /** It is the answer to try first. */ first?: boolean }) {
  const open = useOrder();
  const writer = open && writerOf(open);
  const label = writer ? `Ask ${writer}` : "Write back";
  return (
    <Button
      size="sm"
      variant={first ? "secondary" : "quiet"}
      icon={<Reply className="size-3.5" />}
      aria-label={`${label} about line ${n}`}
      onClick={writeBack}
    >
      {label}
    </Button>
  );
}

/** We have a guess, or several, and not enough to go on. */
export function MatchQuestion({ view, issue }: { view: LineView; issue: Issue }) {
  const candidates = candidatesOn(view);
  return (
    <IssueFrame
      tone="check"
      title={issue.message}
      actions={
        <>
          <Button
            size="sm"
            variant="quiet"
            className="-ml-2.5"
            icon={<Search className="size-3.5" />}
            onClick={() => editLine(view.line.id, "item")}
          >
            {candidates.length > 1 ? "None of these, search the catalog" : "Something else, search the catalog"}
          </Button>
          <AskWriter n={view.n} />
        </>
      }
    >
      <div className="mt-1.5">
        <Candidates view={view} candidates={candidates} numbered />
      </div>
    </IssueFrame>
  );
}

/** Read, and not certain. One yes settles it, and the ways to change it stand beside it. */
export function CheckQuestion({ view, issue }: { view: LineView; issue: Issue }) {
  const { line, n } = view;
  const codes = doubtsOn(line).map(({ code }) => code);
  return (
    <IssueFrame
      tone="ask"
      title={issue.message}
      actions={
        <>
          <Button
            size="sm"
            data-confirm
            aria-label={`Yes, line ${n} is right`}
            icon={<Check className="size-3.5" />}
            onClick={() => confirmLine(view)}
          >
            Yes, that is right
            <KeyHint keys="a" />
          </Button>
          {codes.includes("low-confidence") ? (
            <Button size="sm" variant="quiet" aria-label={`Another item on line ${n}`} onClick={() => editLine(line.id, "item")}>
              Another item
            </Button>
          ) : null}
          {codes.some((code) => code !== "low-confidence") ? (
            <Button size="sm" variant="quiet" aria-label={`Another quantity on line ${n}`} onClick={() => editLine(line.id, "qty")}>
              Another quantity
            </Button>
          ) : null}
          <AskWriter n={n} />
        </>
      }
    />
  );
}

const LeaveOff = ({ view }: { view: LineView }) => (
  <Button size="sm" variant="quiet" aria-label={`Leave line ${view.n} off the quote`} onClick={() => leaveOff(view)}>
    Leave it off
  </Button>
);

/** A file came along that we could not read. Whoever can open it types in what it says. */
function UnreadQuestion({ view, issue }: { view: LineView; issue: Issue }) {
  const { n, line } = view;
  const { start, end } = line.source;
  const rows = unreadRowsIn(useOrder()?.doc.text ?? "");
  // "The attached list" stands somewhere else than the file it means.
  const row = rows.find((one) => one.start <= start && one.end >= end) ?? rows[0];
  return (
    <IssueFrame
      tone="ask"
      title={issue.message}
      actions={
        <>
          {row ? (
            <Button size="sm" icon={<PencilLine className="size-3.5" />} onClick={() => editText(row, line.id)}>
              Type in what it says
            </Button>
          ) : null}
          <Button size="sm" icon={<Search className="size-3.5" />} onClick={() => editLine(line.id, "item")}>
            Search the catalog
          </Button>
          <AskWriter n={n} />
          <LeaveOff view={view} />
        </>
      }
    >
      <p className="mt-0.5 text-body text-pretty text-ink-2">
        If it stays open, the quote asks them to send what it says.
      </p>
    </IssueFrame>
  );
}

/**
 * No item: they did not name one, or nothing on file fits. It does not hold the
 * order up. The quote says where the line stands.
 */
export function NoMatchQuestion(props: { view: LineView; issue: Issue }) {
  return noMatchOf(props.view.line) === "unread" ? <UnreadQuestion {...props} /> : <WithoutItem {...props} />;
}

function WithoutItem({ view, issue }: { view: LineView; issue: Issue }) {
  const { line, n } = view;
  const open = useOrder();
  const quotes = useQuotes();
  const unclear = isUnclear(line);
  const past = open && noMatchOf(line) === "earlier" ? pastOrders(quotes, open) : [];
  const closest = choicesOn(view);
  return (
    <IssueFrame
      tone="ask"
      title={past.length > 0 ? "They mean an order from before. Which one?" : issue.message}
      actions={
        <>
          {unclear ? <AskWriter n={n} first /> : null}
          <Button size="sm" icon={<Search className="size-3.5" />} onClick={() => editLine(line.id, "item")}>
            Search the catalog
          </Button>
          {unclear ? null : (
            <>
              <Button size="sm" icon={<Truck className="size-3.5" />} onClick={() => findSource(line.id)}>
                Find a source
              </Button>
              <AskWriter n={n} />
            </>
          )}
          <LeaveOff view={view} />
        </>
      }
    >
      {past.length > 0 || closest.length > 0 ? (
        <div className="my-1.5">
          {past.length > 0 ? (
            <PastOrders view={view} past={past} />
          ) : (
            <Candidates view={view} candidates={closest} numbered />
          )}
        </div>
      ) : null}
      <p className="mt-0.5 text-body text-pretty text-ink-2">
        {unclear
          ? "If it stays open, the quote asks them which item it is."
          : "If it stays open, the quote says we do not stock it."}
      </p>
    </IssueFrame>
  );
}

/** They named the item but not how many, or it can be read two ways. */
export function QuantityQuestion({ view, issue }: { view: LineView; issue: Issue }) {
  const { line, docId, n } = view;
  const decide = useDesk((s) => s.decide);
  const [qty, setQty] = useState<number | null>(line.qty || null);
  const typed = useRef(false);
  const work = useDesk((s) => s.work[docId]);
  const set = () => {
    typed.current = false;
    if (qty !== null) decide(docId, line.id, { qty });
  };
  useTyped({
    save: () => {
      if (typed.current) set();
      return true;
    },
    keep: () => {
      if (typed.current && useDesk.getState().work[docId] === work) set();
    },
  });
  useMovedOn(line.id, () => {
    if (typed.current) set();
  });
  return (
    <IssueFrame
      tone="check"
      title={issue.message}
      actions={
        <>
          <form
            className="flex items-center gap-2"
            onInput={() => (typed.current = true)}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              typed.current = false;
              setQty(line.qty || null);
            }}
            onSubmit={(event) => {
              event.preventDefault();
              set();
            }}
          >
            <NumberInput
              aria-label={`Quantity on line ${n}`}
              value={qty}
              onChange={setQty}
              {...qtyField(line.sku?.uom)}
              after={line.sku?.uom}
              className="w-28"
            />
            <Button type="submit" disabled={qty === null}>
              Set quantity
            </Button>
          </form>
          <AskWriter n={view.n} />
        </>
      }
    />
  );
}
