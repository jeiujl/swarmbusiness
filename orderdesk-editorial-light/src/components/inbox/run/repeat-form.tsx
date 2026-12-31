"use client";

import clsx from "clsx";
import { Check, Eye, PencilLine } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { qtyField } from "@/components/order/fields";
import { ItemName } from "@/components/order/item-name";
import { whatIf, type LineView } from "@/components/order/line-view";
import { Button, KeyHint, NumberInput, Quoted, Th, toast } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { money, plural, quantity } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import { againRows, alsoWrote, type AgainRow, type PastOrder, type Repeated } from "@/lib/repeat";
import { useSettling } from "@/lib/settling";
import { isUntouched } from "@/lib/inbox";
import type { OpenOrder } from "@/lib/store";
import { useTyped } from "@/lib/typed";

/** Under a count: what it has to do with last time's. */
function CountNote({ row: { had, why, on }, qty, looked }: { row: AgainRow; qty: number | null; looked: boolean }) {
  if (why === "own-line") return `On line ${on!.n} already`;
  if (why === "unclear" && !looked) {
    return (
      <span className="flex items-center gap-1 font-medium text-check">
        <Eye aria-hidden="true" className="size-3.5 shrink-0" />
        Check how many
      </span>
    );
  }
  if (qty !== had) {
    return (
      <span className="flex items-center gap-1 font-medium text-carbon">
        <PencilLine aria-hidden="true" className="size-3.5 shrink-0" />
        Changed from {quantity(had)}
      </span>
    );
  }
  if (on) return `${quantity(on.qty)} more on line ${on.n}`;
  if (why !== "unclear") return null;
  return (
    <span className="flex items-center gap-1">
      <Check aria-hidden="true" className="size-3.5 shrink-0 text-good" />
      Checked
    </span>
  );
}

/**
 * What they had on an earlier order, with every count open to change, because
 * "same as last time" is mostly followed by "but". What follows it has changed the
 * counts already, so somebody has to see those before they are sent. Prices and
 * stock are today's.
 */
export function RepeatForm({
  view,
  open,
  past,
  onAdd,
  onBack,
  isCancelled = () => false,
  footAt = "bottom-0",
}: {
  /** The line that says "same as last time". */
  view: LineView;
  open: OpenOrder;
  past: PastOrder;
  onAdd: (items: Repeated[]) => void;
  onBack: () => void;
  /** It goes away because somebody closed it, not because they went elsewhere. */
  isCancelled?: () => boolean;
  /** Where the buttons stay while a long list scrolls: the edge of the pane, below whatever room it leaves there. */
  footAt?: string;
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const isDone = useRef(false);
  const byPointer = useRef(false);
  /** What stands in the fields, letter by letter. */
  const typed = useRef<Record<number, string>>({});
  const again = useMemo(() => againRows(past, open, view.line.id), [past, open, view.line.id]);
  const wrote = useMemo(() => alsoWrote(open, view.read, again), [open, view.read, again]);
  const [counts, setCounts] = useState<(number | null)[]>(() => again.map(({ qty }) => qty));
  /** The rows somebody has been at. */
  const [looked, setLooked] = useState<ReadonlySet<number>>(new Set());
  const [stuck, setStuck] = useState<string | null>(null);

  const rows = again.map((row, i) => {
    const qty = counts[i];
    return { row, qty, after: qty ? whatIf(view, { skuId: row.sku.id, qty }) : null };
  });
  const taken = rows.filter(({ after }) => after);
  const total = taken.reduce((sum, { after }) => sum + after!.extended, 0);

  const all = again.map((_, i) => i);
  const unclear = all.filter((i) => again[i].why === "unclear" && !looked.has(i));
  const changed = all.filter((i) => again[i].why === "said");
  // One stop is enough for what their words change. Every count that could go either way needs its own.
  const next = unclear[0] ?? (changed.some((i) => looked.has(i)) ? undefined : changed[0]);

  const look = (i: number) => setLooked((before) => (before.has(i) ? before : new Set([...before, i])));
  const goTo = (i: number) => {
    const field = document.getElementById(`${id}-${i}`) as HTMLInputElement;
    field.focus();
    field.select();
    look(i);
  };
  const finish = () => {
    isDone.current = true;
    onAdd(again.flatMap(({ sku }, i) => (counts[i] ? [{ skuId: sku.id, qty: counts[i] }] : [])));
  };

  /** Not empty, and not a number either. */
  const wrong = () => counts.findIndex((qty, i) => qty === null && Boolean(typed.current[i]?.trim()));
  /** What keeps the counts from being saved. The cursor goes there. */
  const problem = (): string | null => {
    const at = wrong();
    if (at >= 0) document.getElementById(`${id}-${at}`)?.focus();
    if (at >= 0) return "Enter a number or clear the field first.";
    return counts.some(Boolean) ? null : "Every item is left out. Set a count, or go back to the question.";
  };

  const send = () => {
    const why = problem();
    setStuck(why);
    if (why) return;
    const at = byPointer.current ? unclear[0] : next;
    byPointer.current = false;
    if (at === undefined) finish();
    else goTo(at);
  };

  const isTyped = counts.some((qty, i) => qty !== again[i].qty);
  useTyped({
    save: () => {
      if (!isTyped) return true;
      const why = problem();
      if (!why && unclear.length === 0) {
        finish();
        return true;
      }
      if (!why) goTo(unclear[0]);
      setStuck(why ?? "Check this count, then add the lines.");
      return false;
    },
    keep: () => {
      if (isDone.current || isCancelled() || !isTyped || !isUntouched(open)) return;
      if (wrong() < 0 && counts.some(Boolean) && unclear.length === 0) return finish();
      isDone.current = true;
      toast({ title: `The counts for ${past.quoteId} are not saved`, body: `${open.doc.id} still asks which order they mean.`, tone: "check" });
    },
  });
  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "run.repeat",
          label: "Add these lines",
          keys: "enter",
          group: "Morning run",
          unlisted: true,
          run: () => form.current?.requestSubmit(),
        },
      ],
      [],
    ),
  );
  const settling = useSettling(unclear.length === 0);

  return (
    <form
      ref={form}
      // A field that takes the focus stops above the buttons that stay in view.
      className="[&_input]:scroll-mt-4 [&_input]:scroll-mb-24"
      onInput={() => setStuck(null)}
      // Held down, Enter would run past the row it has just gone to.
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.repeat) event.preventDefault();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      {wrote ? (
        <p className="mb-3 text-pretty">
          They also wrote:{" "}
          <Quoted className="rounded-sheet bg-canary box-decoration-clone px-1 text-ink!">{wrote}</Quoted>
          {changed.length > 0 ? (
            <span className="text-ink-2"> We changed {plural(changed.length, "count")} to match.</span>
          ) : null}
        </p>
      ) : null}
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
          {rows.map(({ row, row: { sku, had, why }, qty, after }, i) => (
            <tr
              key={`${sku.id}:${i}`}
              onPointerDown={() => look(i)}
              className="not-last:[&>td]:border-b [&>td]:border-line [&>td]:py-2 [&>td]:align-top"
            >
              <td className="pt-3.5! pr-4 text-right text-ink-2">{quantity(had)}</td>
              <td>
                <NumberInput
                  id={`${id}-${i}`}
                  aria-label={`How many ${sku.mpn}`}
                  aria-describedby={`${id}-${i}-note`}
                  value={qty}
                  onChange={(value) => {
                    look(i);
                    setCounts(counts.map((before, at) => (at === i ? value : before)));
                  }}
                  onInput={(event) => (typed.current[i] = event.currentTarget.value)}
                  onKeyUp={(event) => {
                    if (event.key === "Tab") look(i);
                  }}
                  {...qtyField(sku.uom)}
                  min={0}
                  keepWrong
                  after={sku.uom}
                  className={clsx(
                    qty !== had && why !== "own-line" && "[&_input]:border-carbon [&_input]:font-medium [&_input]:text-carbon",
                  )}
                />
                {/* The height is there for every row, so a count can change without moving the rest. */}
                <p id={`${id}-${i}-note`} className="mt-1 min-h-5 text-small whitespace-nowrap text-ink-2">
                  <CountNote row={row} qty={qty} looked={looked.has(i)} />
                </p>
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
      {stuck ? (
        <p role="alert" className="mt-3 text-small font-medium text-stop">
          {stuck}
        </p>
      ) : null}
      <div
        className={clsx("sticky mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line bg-paper py-3", footAt)}
        {...settling}
      >
        <Button
          type="submit"
          variant="primary"
          disabled={taken.length === 0}
          onClick={(event) => (byPointer.current = event.detail > 0)}
        >
          {unclear.length > 0 ? `Check ${plural(unclear.length, "count")}` : `Add ${plural(taken.length, "line")}`}
          {/* The first Enter goes to a count to look at, not here. */}
          <span className={clsx("inline-flex", unclear.length === 0 && next !== undefined && "opacity-40")}>
            <KeyHint keys="enter" onInk />
          </span>
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            isDone.current = true;
            onBack();
          }}
        >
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
