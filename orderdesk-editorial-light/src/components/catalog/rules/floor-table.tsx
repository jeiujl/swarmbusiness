"use client";

import clsx from "clsx";
import { memo, useRef, type KeyboardEvent } from "react";
import { CATEGORIES, DIVISION_LABEL, TIER_LABEL, TIERS, type Category } from "@/data/categories";
import { floorKey, floorLabel, readFloor } from "@/lib/floors";
import type { CategoryId, Division, MarginRules, Tier } from "@/lib/types";
import { keepFloor, lookAt, settleFloor, typeFloor, useFloorDraft } from "./draft";

const DIVISIONS = Object.keys(DIVISION_LABEL) as Division[];

/** Every row lays itself out the same way. Where it is narrow the category gets a line of its own. */
export const ROW = clsx(
  "grid grid-cols-[minmax(0,1fr)_repeat(4,var(--cell))] items-center [--cell:7.125rem] @max-[40rem]:[--cell:6rem]",
  "@max-[36rem]:grid-cols-4 @max-[36rem]:gap-x-1",
);
/** A floor with its target beside it, and under it where four pairs in a row would run into each other. */
export const PAIR =
  "grid grid-cols-[3.75rem_minmax(0,1fr)] items-center gap-x-2 @max-[40rem]:grid-cols-[3.5rem_minmax(0,1fr)] @max-[40rem]:gap-x-1.5 @max-[36rem]:block @max-[36rem]:text-right";

/** The field the problem of a floor is written in, for the ones that cannot see it is about theirs. */
export const PROBLEM_ID = "floor-problem";

/** A ground a little wider than the table, so figures and focus rings at its edges have room. */
const BEHIND = "before:absolute before:inset-y-0 before:-inset-x-2 before:-z-1 before:content-['']";

const cellOf = (key: string) => document.querySelector<HTMLInputElement>(`[data-floor="${CSS.escape(key)}"]`);

export const focusFloor = (category: CategoryId, tier: Tier) => cellOf(floorKey(category, tier))?.focus();

/** One floor. Reads like a figure in a table, and takes whatever way of writing a percentage. */
const Floor = memo(function Floor({
  category,
  tier,
  saved,
  target,
  text,
  rules,
}: {
  category: Category;
  tier: Tier;
  saved: number;
  target: number;
  /** What was typed over it. */
  text: string | undefined;
  rules: MarginRules;
}) {
  const key = floorKey(category.id, tier);
  const pressed = useRef(false);
  const read = text === undefined ? { value: saved } : readFloor(text, target);
  const problem = "problem" in read ? read.problem : null;
  const changed = problem !== null || ("value" in read && read.value !== saved);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const by = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (by) {
      event.preventDefault();
      const points = Number((("value" in read ? read.value : saved) * 100).toFixed(1));
      // From 19.5 the next whole points are 20 and 19.
      const next = by > 0 ? Math.floor(points) + 1 : Math.ceil(points) - 1;
      typeFloor(key, floorLabel(Math.min(target, Math.max(0, next / 100))));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const next = CATEGORIES[CATEGORIES.indexOf(category) + (event.shiftKey ? -1 : 1)];
      if (next) focusFloor(next.id, tier);
    } else if (event.key === "Escape" && text !== undefined) {
      event.stopPropagation();
      keepFloor(key);
    }
  };

  return (
    <input
      type="text"
      role="spinbutton"
      inputMode="decimal"
      autoComplete="off"
      data-floor={key}
      aria-label={`${category.label}, ${TIER_LABEL[tier]}, floor`}
      aria-valuemin={0}
      aria-valuemax={Number((target * 100).toFixed(1))}
      aria-valuenow={"value" in read ? Number((read.value * 100).toFixed(1)) : undefined}
      aria-valuetext={
        "value" in read ? `${floorLabel(read.value)}${changed ? `, was ${floorLabel(saved)}` : ""}` : undefined
      }
      aria-invalid={problem !== null}
      aria-errormessage={problem === null ? undefined : PROBLEM_ID}
      title={problem ?? (changed ? `Was ${floorLabel(saved)}` : undefined)}
      value={text ?? floorLabel(saved)}
      onChange={(event) => typeFloor(key, event.target.value)}
      onFocus={(event) => {
        lookAt(category.id, tier);
        if (!pressed.current) event.currentTarget.select();
      }}
      onPointerDown={(event) => (pressed.current = document.activeElement !== event.currentTarget)}
      onClick={(event) => {
        // The first click takes the whole figure, so typing replaces it. The next one puts the caret.
        if (pressed.current) event.currentTarget.select();
        pressed.current = false;
      }}
      onBlur={() => settleFloor(category.id, tier, rules)}
      onKeyDown={onKeyDown}
      className={clsx(
        "h-8 w-full rounded-control border px-1.5 text-right touch:h-10",
        problem !== null
          ? "border-stop bg-stop-wash text-stop"
          : changed
            ? "border-carbon-line bg-carbon-wash font-semibold text-carbon"
            : "border-line bg-paper hover:border-edge",
      )}
    />
  );
});

/** Floors by category and tier, each with the target beside it. */
export function FloorTable({
  rules,
  shown,
  onShow,
}: {
  rules: MarginRules;
  /** The category the chart is about. */
  shown: CategoryId;
  onShow: (category: CategoryId) => void;
}) {
  const draft = useFloorDraft((s) => s.draft);
  return (
    <table role="table" aria-label="Margin floors" className="block w-full">
      <thead role="rowgroup" className={clsx("sticky top-0 z-1 block border-b border-line pt-3 text-small", BEHIND, "before:bg-paper")}>
        <tr role="row" className={ROW}>
          <th role="columnheader" scope="col" className="@max-[36rem]:sr-only">
            <span className="sr-only">Category</span>
          </th>
          {TIERS.map((tier) => (
            <th key={tier} role="columnheader" scope="col" className="truncate pb-2 pl-2 text-left font-medium @max-[36rem]:pr-1.5 @max-[36rem]:pl-0 @max-[36rem]:text-right">
              {TIER_LABEL[tier]}
            </th>
          ))}
        </tr>
      </thead>
      {DIVISIONS.map((division) => (
        <tbody key={division} role="rowgroup" className="block pb-3">
          <tr role="row" className="block">
            <th role="rowheader" scope="rowgroup" colSpan={5} className="block pt-5 pb-1.5 text-left font-semibold">
              {DIVISION_LABEL[division]}
            </th>
          </tr>
          {CATEGORIES.filter((category) => category.division === division).map((category) => {
            const { floor, target } = rules[category.id];
            const here = category.id === shown;
            return (
              <tr
                key={category.id}
                role="row"
                className={clsx(
                  ROW,
                  "relative isolate border-t border-line py-1.5 @max-[36rem]:pt-1 @max-[36rem]:pb-2.5",
                  here && clsx(BEHIND, "@min-[60rem]/page:before:bg-desk"),
                )}
              >
                <th role="rowheader" scope="row" className="min-w-0 pr-3 text-left font-normal @max-[36rem]:col-span-4">
                  <button
                    type="button"
                    aria-pressed={here}
                    onClick={() => onShow(category.id)}
                    className={clsx(
                      "block max-w-full truncate rounded-tag py-1 text-left hover:text-carbon hover:underline touch:min-h-10 touch:min-w-10 touch:py-2",
                      here && "@min-[60rem]/page:font-medium",
                    )}
                  >
                    {category.label}
                  </button>
                </th>
                {TIERS.map((tier) => (
                  <td key={tier} role="cell" className={PAIR}>
                    <Floor
                      category={category}
                      tier={tier}
                      saved={floor[tier]}
                      target={target[tier]}
                      text={draft[floorKey(category.id, tier)]}
                      rules={rules}
                    />
                    <span className="text-small text-ink-3 @max-[36rem]:block @max-[36rem]:pt-0.5 @max-[36rem]:pr-1.5">
                      <span className="sr-only">Target </span>
                      {floorLabel(target[tier])}
                    </span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}
