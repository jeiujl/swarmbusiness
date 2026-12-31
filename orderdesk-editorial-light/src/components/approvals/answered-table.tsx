"use client";

import clsx from "clsx";
import { CircleCheck, CircleX, Ellipsis } from "lucide-react";
import { useMemo } from "react";
import { FilterButton, type FilterOption } from "@/components/filters/filter-button";
import { OrderLink } from "@/components/shell/order-link";
import { Button, EmptyState, Menu, Td, Th, toast } from "@/components/ui";
import {
  accountFor,
  accountKey,
  allowedPrice,
  ANSWERED_DEFAULTS,
  answerKind,
  askAgain,
  filterAnswered,
  tally,
  underFloor,
  type AnsweredFilters,
  type Ask,
} from "@/lib/asks";
import { money, quantity, receivedLabel, unitMoney } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useGoTo } from "@/lib/inbox";
import { useMe } from "@/lib/store";
import { accountOf, outcomeOf } from "./ask-item";

/** Distinct values of one column with how many rows each would leave. */
function optionsOf(asks: Ask[], any: string, of: (ask: Ask) => [value: string, label: string]): FilterOption[] {
  const found = new Map<string, FilterOption & { count: number }>();
  for (const ask of asks) {
    const [value, label] = of(ask);
    const known = found.get(value);
    if (known) known.count += 1;
    else found.set(value, { value, label, count: 1 });
  }
  const sorted = [...found.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  return [{ value: "", label: any, count: asks.length }, ...sorted];
}

const KINDS = [
  { value: "as-asked", label: "Approved as asked" },
  { value: "another-price", label: "Approved at another price" },
  { value: "declined", label: "Declined" },
];

function Filters({
  asks,
  filters,
  onChange,
}: {
  asks: Ask[];
  filters: AnsweredFilters;
  onChange: (next: Partial<AnsweredFilters>) => void;
}) {
  const without = (key: keyof AnsweredFilters) => filterAnswered(asks, filters, key);
  const kinds = without("answer");
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <FilterButton
        label="Answer"
        options={[
          { value: "", label: "Any", count: kinds.length },
          ...KINDS.map((kind) => ({
            ...kind,
            count: kinds.filter(({ exception }) => answerKind(exception) === kind.value).length,
          })),
        ]}
        value={filters.answer}
        onChange={(answer) => onChange({ answer })}
      />
      <FilterButton
        label="Account"
        options={optionsOf(without("account"), "Any", (ask) => [
          accountKey(ask),
          accountFor(ask)?.name ?? "No account on file",
        ])}
        value={filters.account}
        onChange={(account) => onChange({ account })}
      />
      <FilterButton
        label="Asked by"
        options={optionsOf(without("by"), "Anyone", ({ exception: { askedBy } }) => [askedBy, askedBy])}
        value={filters.by}
        onChange={(by) => onChange({ by })}
      />
      {filters.answer || filters.account || filters.by ? (
        <Button
          variant="quiet"
          size="sm"
          onClick={() => onChange({ ...ANSWERED_DEFAULTS, state: "answered" })}
        >
          Clear
        </Button>
      ) : null}
    </div>
  );
}

/** Who it was for and why, in its own column or, where there is no room for one, under the answer. */
function Request({ ask, withItem = false, className }: { ask: Ask; withItem?: boolean; className?: string }) {
  const { seen, exception } = ask;
  return (
    <span className={className}>
      <OrderLink doc={ask.open.doc} className="rounded-tag text-left font-medium hover:text-carbon hover:underline">
        {accountOf(ask)}
      </OrderLink>
      <span className="block text-small text-pretty text-ink-2">
        {exception.askedBy}: {exception.reason}
      </span>
      {withItem ? (
        <span className="mt-1.5 block text-small text-pretty text-ink-2">
          {quantity(seen.qty)} {seen.sku.uom} {seen.sku.mpn} at {unitMoney(exception.price)}, floor{" "}
          {unitMoney(seen.floorPrice)}
        </span>
      ) : null}
    </span>
  );
}

/** "3 approved and 1 declined. $96.40 given up against the floor." */
function summaryOf(asks: Ask[]): string {
  const { approved, declined, givenUp } = tally(asks);
  const parts = [approved && `${approved} approved`, declined && `${declined} declined`].filter(Boolean);
  if (parts.length === 0) return "0 answers";
  return `${parts.join(" and ")}. ${givenUp > 0 ? `${money(givenUp)} given up against the floor.` : ""}`.trim();
}

function Row({ ask }: { ask: Ask }) {
  const now = useNow();
  const me = useMe();
  const goTo = useGoTo();
  const { exception, seen, open } = ask;
  const { sku, qty, floorPrice } = seen;
  const declined = exception.status === "declined";
  const Icon = declined ? CircleX : CircleCheck;
  const can = me.role === "manager" && !open.work.approved && !open.work.setAside;
  const allowed = allowedPrice(exception);
  return (
    <tr className="group/row hover:bg-desk">
      <Td className="py-2.5 align-top @max-[60rem]:w-full">
        <span className="flex items-start gap-2">
          <Icon aria-hidden="true" className={clsx("mt-0.5 size-4 shrink-0", declined ? "text-stop" : "text-good")} />
          <span className="min-w-0">
            <span className="block font-medium">{outcomeOf(ask)}</span>
            <span className="block text-small text-pretty text-ink-2">
              {exception.decidedBy}
              {exception.note ? `: ${exception.note}` : null}
            </span>
            <Request ask={ask} withItem className="mt-1.5 hidden @max-[60rem]:block" />
          </span>
        </span>
      </Td>
      <Td className="py-2.5 align-top @max-[60rem]:hidden">
        <Request ask={ask} />
      </Td>
      <Td className="py-2.5 align-top @max-[60rem]:hidden">
        <span className="block font-medium">{sku.mpn}</span>
        <span className="block text-small text-ink-2">
          {quantity(qty)} {sku.uom}
        </span>
      </Td>
      <Td align="right" className="py-2.5 align-top @max-[60rem]:hidden">
        {unitMoney(exception.price)}
        <span className="block text-small whitespace-nowrap text-ink-2">Floor {unitMoney(floorPrice)}</span>
      </Td>
      <Td align="right" className="py-2.5 align-top @max-[60rem]:hidden">
        {allowed === null ? <span className="text-ink-3">None</span> : money(underFloor(seen, allowed))}
      </Td>
      <Td align="right" className="py-2.5 align-top whitespace-nowrap text-ink-2 @max-[60rem]:hidden">
        {now && exception.decidedAt ? receivedLabel(exception.decidedAt, now) : null}
      </Td>
      <Td align="right" className="py-1.5 align-top">
        <Menu
          label={`More about ${sku.mpn} for ${accountOf(ask)}`}
          icon={<Ellipsis className="size-4" />}
          align="end"
          variant="quiet"
          size="sm"
          items={[
            { label: "Open the order", onSelect: () => goTo(open.doc.id) },
            {
              label: "Answer it again",
              hint: can ? undefined : open.work.approved ? "The quote is filed" : "Only a manager can",
              disabled: !can,
              onSelect: () => {
                const undo = askAgain(ask);
                toast({
                  title: `${sku.mpn} at ${unitMoney(exception.price)} waits for an answer again`,
                  tone: "neutral",
                  action: { label: "Undo", run: undo },
                });
              },
            },
          ]}
        />
      </Td>
    </tr>
  );
}

/** Answers on file, to see what was allowed, to whom and why. */
export function AnsweredTable({
  asks,
  filters,
  onChange,
}: {
  asks: Ask[];
  filters: AnsweredFilters;
  onChange: (next: Partial<AnsweredFilters>) => void;
}) {
  const shown = useMemo(() => filterAnswered(asks, filters), [asks, filters]);

  if (asks.length === 0) {
    return (
      <EmptyState title="No answers yet" className="px-0!">
        Every price a manager approves or declines is kept here, with the reason.
      </EmptyState>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <Filters asks={asks} filters={filters} onChange={onChange} />
        <p role="status" className="text-small text-ink-2">
          {summaryOf(shown)}
        </p>
      </div>
      {shown.length === 0 ? (
        <EmptyState
          title="No answer matches these filters"
          className="px-0!"
          action={<Button onClick={() => onChange({ ...ANSWERED_DEFAULTS, state: "answered" })}>Clear the filters</Button>}
        />
      ) : (
        <table aria-label="Answered asks" className="mt-3 w-full border-separate border-spacing-0">
          <thead>
            <tr>
              <Th className="w-[26%] @max-[60rem]:w-auto">Answer</Th>
              <Th className="@max-[60rem]:hidden">Account and reason</Th>
              <Th className="w-40 @max-[60rem]:hidden">Item</Th>
              <Th align="right" className="w-32 @max-[60rem]:hidden">Asked</Th>
              <Th align="right" className="w-28 @max-[60rem]:hidden">Given up</Th>
              <Th align="right" className="w-28 @max-[60rem]:hidden">Answered</Th>
              <Th className="w-14">
                <span className="sr-only">More</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {shown.map((ask) => (
              <Row key={ask.id} ask={ask} />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
