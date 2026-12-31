"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Unread } from "@/components/inbox/words";
import { Button, Drawer, Page, Skeleton, toast } from "@/components/ui";
import { CATEGORIES, CATEGORY_BY_ID } from "@/data/categories";
import { useCommands, type Command } from "@/lib/commands";
import { backToDefaults, changesIn, floorKey, floorLabel, overridesOf, rulesWith } from "@/lib/floors";
import { isoDay, money, plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { floorsAtWork, impactOnOrders, impactOnSold, soldSince, type Sold } from "@/lib/impact";
import { openIds } from "@/lib/inbox";
import { useOpenOrders } from "@/lib/reading";
import { useBook, useDesk, useMe, useQuotes, useRules } from "@/lib/store";
import type { CategoryId } from "@/lib/types";
import { forgetFloorDraft, lookAt, settleFloor, tryFloors, typeFloor, undoFloor, useFloorDraft } from "./rules/draft";
import { Effect } from "./rules/effect";
import { FloorTable } from "./rules/floor-table";
import { MarginStrip } from "./rules/margin-strip";
import { QuantityBreaks } from "./rules/quantity-breaks";
import { SaveBar } from "./rules/save-bar";

/** How far back we look. */
const DAYS = 45;

function startOf(day: string): Date {
  const since = new Date(`${day}T00:00:00`);
  since.setDate(since.getDate() - DAYS);
  return since;
}

/** Where the floors had the most to do, which is where moving one shows the most. */
function liveliest(sold: Sold[]): CategoryId {
  const score = new Map<CategoryId, number>();
  for (const { category, asked, allowed } of sold) {
    score.set(category, (score.get(category) ?? 0) + (asked !== null || allowed ? 100 : 1));
  }
  return CATEGORIES.reduce((best, { id }) => ((score.get(id) ?? 0) > (score.get(best) ?? 0) ? id : best), CATEGORIES[0].id);
}

/** What floors are for, and what they were worth. */
function Description({ sold }: { sold: Sold[] | null }) {
  const about = "A price under its floor stops the order until a manager approves it. The target is where our own prices start.";
  if (!sold) {
    return (
      <>
        {about}{" "}
        <Unread>In the last 45 days the floors held 13 prices, worth $1,033.38. A manager let 4 prices go under them and gave up $233.40.</Unread>
      </>
    );
  }
  const { held, kept, allowed, givenUp } = floorsAtWork(sold);
  return (
    <>
      {about}
      {held > 0 ? ` In the last ${DAYS} days the floors held ${plural(held, "price")}, worth ${money(kept)}.` : null}
      {allowed > 0 ? ` A manager let ${plural(allowed, "price")} go under them and gave up ${money(givenUp)}.` : null}
    </>
  );
}

/** The margin we never go under without asking, by category and kind of account, and what moving it would do. */
export function MarginRulesView() {
  const now = useNow();
  const manager = useMe().role === "manager";
  const book = useBook();
  const rules = useRules();
  const quotes = useQuotes();
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const draft = useFloorDraft((s) => s.draft);
  const picked = useFloorDraft((s) => s.category);
  const tier = useFloorDraft((s) => s.tier);
  const canUndo = useFloorDraft((s) => s.past.length > 0);

  const { changes, problems } = useMemo(() => changesIn(draft, rules), [draft, rules]);
  const next = useMemo(() => rulesWith(rules, changes), [rules, changes]);

  const day = now ? isoDay(now) : null;
  const sold = useMemo(
    () => (day ? soldSince(quotes, startOf(day), rules, book) : null),
    [day, quotes, rules, book],
  );
  const ids = useMemo(() => openIds({ docs, work }), [docs, work]);
  const orders = useOpenOrders(ids, true);
  const read = orders.filter((open) => open !== null).length;

  // A floor being dragged moves at once, and the lists follow as fast as they can.
  const tried = useDeferredValue(changes);
  const onSold = useMemo(() => impactOnSold(sold ?? [], tried), [sold, tried]);
  const onDesk = useMemo(
    () => (read < ids.length ? null : impactOnOrders(orders, rulesWith(rules, tried))),
    [read, ids, orders, rules, tried],
  );

  const shown = picked ?? (sold ? liveliest(sold) : CATEGORIES[0].id);
  const category = CATEGORY_BY_ID[shown];
  const lines = useMemo(() => sold?.filter((line) => line.category === shown) ?? [], [sold, shown]);

  const beside = useRef<HTMLElement>(null);
  const [looking, setLooking] = useState(false);
  const show = (id: CategoryId) => {
    lookAt(id);
    if (beside.current?.offsetParent == null) setLooking(true);
  };

  /** Enter goes on to the next category, which is not the one the changes are about. */
  const lookAtEffect = () => {
    const last = changes.at(-1);
    if (last && !changes.some((change) => change.category === shown)) lookAt(last.category, last.tier);
    setLooking(true);
  };

  const stopping = onDesk?.stopped.length ?? 0;
  const save = useMemo(
    () => () => {
      const { floors: before, setFloors } = useDesk.getState();
      setFloors(overridesOf(next));
      forgetFloorDraft();
      toast({
        tone: "good",
        title: `${plural(changes.length, "floor")} saved`,
        body:
          stopping > 0
            ? `${plural(stopping, "price")} on open orders ${stopping === 1 ? "is" : "are"} under them now.`
            : "Open orders are held to them from now on.",
        action: { label: "Undo", run: () => setFloors(before) },
      });
    },
    [next, changes, stopping],
  );

  const original = Object.keys(overridesOf(next)).length === 0 && problems.length === 0;
  const reset = useMemo(() => () => tryFloors(backToDefaults(rules)), [rules]);

  useCommands(
    useMemo(
      (): Command[] => [
        {
          id: "floors.save",
          label: "Save floors",
          group: "Margin rules",
          keys: "mod+enter",
          whileTyping: true,
          disabled:
            problems.length > 0
              ? "One of them cannot be saved the way it is"
              : changes.length === 0
                ? "No floor has changed"
                : manager
                  ? undefined
                  : "Only a manager can save floors",
          run: save,
        },
        {
          id: "floors.undo",
          label: "Undo the last floor",
          group: "Margin rules",
          keys: "mod+z",
          whileTyping: true,
          disabled: canUndo ? undefined : "No floor has changed",
          run: undoFloor,
        },
        {
          id: "floors.reset",
          label: "Reset floors to defaults",
          group: "Margin rules",
          disabled: original ? "Every floor is at its default" : undefined,
          run: reset,
        },
      ],
      [problems, changes, manager, canUndo, original, save, reset],
    ),
  );

  const strip = sold ? (
    <MarginStrip
      category={category}
      lines={lines}
      days={DAYS}
      saved={rules[shown]}
      next={next[shown]}
      at={picked ? tier : null}
      onGrab={(at) => lookAt(shown, at)}
      onFloor={(at, floor) => typeFloor(floorKey(shown, at), floorLabel(floor))}
      onDrop={(at) => settleFloor(shown, at, rules)}
    />
  ) : (
    <Skeleton className="h-[21.625rem] w-full @min-[68rem]/page:h-[20.375rem]" />
  );
  const effect = (
    <Effect changes={tried} desk={onDesk} reading={{ done: read, of: ids.length }} sold={onSold} days={DAYS} />
  );
  const wentOut = lines.length > 0 ? `${plural(lines.length, "price")} went out in the last ${DAYS} days` : `Nothing went out in the last ${DAYS} days`;

  return (
    <Page title="Margin rules" description={<Description sold={sold} />}>
      <div className="@container/page">
        <div className="grid gap-x-10 @min-[60rem]/page:grid-cols-[minmax(0,1fr)_21rem] @min-[68rem]/page:grid-cols-[minmax(0,1fr)_27rem] @min-[68rem]/page:gap-x-12">
          <div className="@container min-w-0 @min-[60rem]/page:[anchor-name:--notices]">
            <div className="flex h-8 items-center justify-between gap-4 touch:h-10">
              <p className="text-small text-ink-2">
                The floor, with its target <span className="@max-[36rem]:hidden">beside</span>
                <span className="hidden @max-[36rem]:inline">under</span> it
              </p>
              {original ? null : (
                <Button variant="quiet" size="sm" onClick={reset} className="-mr-2">
                  Reset to defaults
                </Button>
              )}
            </div>
            <FloorTable rules={rules} shown={shown} onShow={show} />
            <QuantityBreaks category={category} rule={next[shown]} />
            {changes.length + problems.length > 0 ? (
              <SaveBar changed={changes.length} problems={problems} onSave={save} onLook={lookAtEffect} />
            ) : null}
          </div>
          <aside
            ref={beside}
            aria-label="What the floors do"
            className="sticky top-0 -mx-1 max-h-[calc(100dvh-1.25rem)] self-start overflow-y-auto px-1 pt-1 pb-24 @max-[60rem]/page:hidden"
          >
            <h2 className="text-heading font-semibold">{category.label}</h2>
            <p className="mt-0.5 mb-3 text-ink-2">{sold ? wentOut : <Unread>22 prices went out in the last 45 days</Unread>}</p>
            {strip}
            <div className="mt-6 border-t border-line pt-5">{effect}</div>
          </aside>
        </div>
      </div>
      <Drawer open={looking} onClose={() => setLooking(false)} title={category.label} description={wentOut}>
        {strip}
        <div className="mt-6 border-t border-line pt-5">{effect}</div>
      </Drawer>
    </Page>
  );
}
