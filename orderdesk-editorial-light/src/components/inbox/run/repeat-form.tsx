"use client";

import clsx from "clsx";
import { useCallback, useMemo, useState } from "react";
import { qtyField } from "@/components/order/fields";
import { ItemName } from "@/components/order/item-name";
import { whatIf, type LineView } from "@/components/order/line-view";
import { Button, KeyHint, NumberInput, Th } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { money, plural, quantity } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import type { PastOrder, Repeated } from "@/lib/repeat";
import { useTyped } from "@/lib/typed";

/**
 * What they had on an earlier order, with every count open to change, because
 * "same as last time" is mostly followed by "but". Prices and stock are today's.
 */
export function RepeatForm({
  view,
  past,
  onAdd,
  onBack,
}: {
  /** The line that says "same as last time". */
  view: LineView;
  past: PastOrder;
  onAdd: (items: Repeated[]) => void;
  onBack: () => void;
}) {
  const [counts, setCounts] = useState<(number | null)[]>(() => past.items.map(({ qty }) => qty));
  const rows = past.items.map(({ sku, qty: had }, i) => {
    const qty = counts[i];
    return { sku, had, qty, after: qty ? whatIf(view, { skuId: sku.id, qty }) : null };
  });
  const taken = rows.filter(({ after }) => after);
  const total = taken.reduce((sum, { after }) => sum + after!.extended, 0);

  const add = useCallback(() => {
    const items = past.items.flatMap(({ sku }, i) => {
      const qty = counts[i];
      return qty ? [{ skuId: sku.id, qty }] : [];
    });
    if (items.length > 0) onAdd(items);
  }, [past, counts, onAdd]);
  useTyped({
    save: () => {
      if (counts.some((qty, i) => qty !== past.items[i].qty)) add();
      return true;
    },
  });
  useCommands(
    useMemo(
      (): Command[] => [
        { id: "run.repeat", label: "Add these lines", keys: "enter", group: "Morning run", unlisted: true, run: add },
      ],
      [add],
    ),
  );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
    >
      <table aria-label={`Items of ${past.quoteId}`} className="w-full table-fixed border-separate border-spacing-0">
        <thead>
          <tr>
            <Th align="right" className="w-18 px-0! pr-4! @max-[30rem]:w-14">
              {/* Two words over a two digit number: the phone keeps the one that matters. */}
              Last <span className="@max-[30rem]:sr-only">time</span>
            </Th>
            <Th className="w-32 px-0!">This time</Th>
            <Th className="pl-4!">Item</Th>
            <Th align="right" className="w-28 pr-0! @max-[30rem]:hidden">
              Total
            </Th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ sku, had, qty, after }, i) => (
            <tr key={`${sku.id}:${i}`} className="[&>td]:border-b [&>td]:border-line [&>td]:py-2 [&>td]:align-top">
              <td className="pt-3.5! pr-4 text-right text-ink-2">{quantity(had)}</td>
              <td>
                <NumberInput
                  aria-label={`How many ${sku.mpn}`}
                  value={qty}
                  onChange={(value) => setCounts(counts.map((before, at) => (at === i ? value : before)))}
                  {...qtyField(sku.uom)}
                  min={0}
                  after={sku.uom}
                  className={clsx(qty !== had && "[&_input]:border-carbon [&_input]:font-medium [&_input]:text-carbon")}
                />
              </td>
              <td className={clsx("pt-3.5! pl-4", !after && "*:opacity-60")}>
                <ItemName item={sku} wrap />
                <span className="hidden text-small text-ink-2 @max-[30rem]:block">
                  {after ? `${money(after.extended)}, ${stockLabel(after.stock!)}` : "Left out"}
                </span>
              </td>
              <td className="pt-3.5! pl-4 text-right whitespace-nowrap @max-[30rem]:hidden">
                {after ? (
                  <>
                    <span className="block font-medium">{money(after.extended)}</span>
                    <span className={clsx("block text-small", after.stock!.short > 0 ? "text-check" : "text-ink-2")}>
                      {stockLabel(after.stock!)}
                    </span>
                  </>
                ) : (
                  <span className="text-ink-3">Left out</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {past.gone.length > 0 ? (
        <p className="mt-3 text-small text-pretty text-ink-2">
          {past.gone.join(", ")} {past.gone.length === 1 ? "was" : "were"} on it too, and{" "}
          {past.gone.length === 1 ? "is" : "are"} not in our catalog.
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" variant="primary" disabled={taken.length === 0}>
          Add {plural(taken.length, "line")}
          <KeyHint keys="enter" onInk />
        </Button>
        <Button variant="quiet" onClick={onBack}>
          Back to the question
          <KeyHint keys="escape" />
        </Button>
        <p role="status" className="ml-auto text-ink-2">
          <span className="font-medium text-ink">{money(total)}</span> at today&apos;s prices
        </p>
      </div>
    </form>
  );
}
