"use client";

import { memo, useImperativeHandle, useRef } from "react";
import type { KeyboardEvent, Ref } from "react";
import { Lamp } from "@/components/ui/lamp";
import {
  SortHeader,
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
  type SortState,
} from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { count, plural } from "@/lib/format";
import { TRADE_LABEL } from "@/lib/labels";
import { hasMissed, lastCall, patchFor, stageOf } from "@/lib/prospects";
import type { ProspectOrder, ProspectPatches } from "@/lib/prospects";
import { formatDay, formatTime } from "@/lib/time";
import type { ProspectStage, RankedProspect, TestCall } from "@/lib/types";
import { StageTag } from "./stage-buttons";
import { sayRating, sayResult, TEST_RESULT_LAMP } from "./words";

const COLUMNS = 5;

const buttonsIn = (table: HTMLElement | null) =>
  Array.from(table?.querySelectorAll<HTMLButtonElement>("[data-prospect]") ?? []);

/** Lets the search box hand over to the list. */
export interface ProspectTableHandle {
  focus: () => void;
}

export interface ProspectTableProps {
  prospects: readonly RankedProspect[];
  patches: ProspectPatches;
  pickedId: string | null;
  /** Beside the list, details follow the arrow keys. In a drawer they wait for Enter. */
  followsKeys: boolean;
  onPick: (id: string) => void;
  sort: SortState<ProspectOrder>;
  onSort: (sort: SortState<ProspectOrder>) => void;
  ref?: Ref<ProspectTableHandle>;
}

/**
 * The ranked list. It is one stop for the Tab key; the arrow keys, Home and End move through it, so the
 * details are one more Tab away instead of thirty.
 */
export function ProspectTable({
  prospects,
  patches,
  pickedId,
  followsKeys,
  onPick,
  sort,
  onSort,
  ref,
}: ProspectTableProps) {
  const table = useRef<HTMLTableElement>(null);
  const tabStop = prospects.some(({ id }) => id === pickedId) ? pickedId : prospects[0]?.id;

  useImperativeHandle(ref, () => ({
    focus: () =>
      buttonsIn(table.current)
        .find((button) => button.tabIndex === 0)
        ?.focus(),
  }));

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const buttons = buttonsIn(event.currentTarget);
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    if (at < 0) return;
    const last = buttons.length - 1;
    const to: Partial<Record<string, number>> = {
      ArrowDown: Math.min(at + 1, last),
      ArrowUp: Math.max(at - 1, 0),
      Home: 0,
      End: last,
    };
    const next = buttons[to[event.key] ?? -1];
    if (!next) return;
    event.preventDefault();
    next.focus();
    if (followsKeys && next.dataset.prospect) onPick(next.dataset.prospect);
  };

  // By score, best first, the shops that always answer are one block at the end. It gets a line of its
  // own, because a 25 under a 50 needs a reason and a 25 under a 20 needs one even more.
  const answers =
    sort.column === "score" && sort.direction === "desc"
      ? prospects.findIndex((prospect) => !hasMissed(prospect))
      : -1;

  return (
    <Table ref={table} caption="Shops ranked by how much they need a call">
      <TableHead>
        <Th>Shop</Th>
        <SortHeader
          column="last_call"
          sort={sort}
          onSort={onSort}
          first="desc"
          className="max-md:hidden"
        >
          Called after 6 PM
        </SortHeader>
        <Th className="max-lg:hidden">Website</Th>
        <SortHeader
          column="reviews"
          sort={sort}
          onSort={onSort}
          first="desc"
          align="right"
          className="max-md:hidden"
        >
          Reviews
        </SortHeader>
        <SortHeader column="score" sort={sort} onSort={onSort} first="desc" align="right">
          Score
        </SortHeader>
      </TableHead>
      <TableBody onKeyDown={onKeyDown}>
        {prospects.map((prospect, index) => [
          index === answers && index > 0 && (
            <tr key="answers">
              <td
                colSpan={COLUMNS}
                className="border-y border-line bg-steel-50 px-4 py-2 text-sm text-muted"
              >
                These picked up every time, so they go last whatever they score.
              </td>
            </tr>
          ),
          <Row
            key={prospect.id}
            prospect={prospect}
            stage={stageOf(patchFor(patches, prospect.id))}
            picked={prospect.id === pickedId}
            tabStop={prospect.id === tabStop}
            onPick={onPick}
          />,
        ])}
      </TableBody>
    </Table>
  );
}

interface RowProps {
  prospect: RankedProspect;
  stage: ProspectStage;
  picked: boolean;
  tabStop: boolean;
  onPick: (id: string) => void;
}

/** Only the rows that change are drawn again, so typing in the search box or in a draft stays instant. */
const Row = memo(function Row({ prospect, stage, picked, tabStop, onPick }: RowProps) {
  const { id, rank, name, trade, area, website, reviewCount, rating, claims247, score } = prospect;
  const call = lastCall(prospect);
  const pick = () => onPick(id);
  return (
    <Tr selected={picked} onOpen={pick}>
      <Td className="max-md:align-top">
        <div className="flex gap-3">
          <span className="w-5 shrink-0 text-right font-display text-lg leading-[1.3] font-bold tabular-nums">
            {rank}
          </span>
          <div className="min-w-0">
            <button
              type="button"
              data-prospect={id}
              tabIndex={tabStop ? 0 : -1}
              aria-describedby={`${id}-call ${id}-score`}
              onClick={pick}
              // The heading row stays put above the list and would cover a row brought in from there.
              className="stretch-target scroll-mt-14 text-left font-medium xl:whitespace-nowrap"
            >
              {name}
            </button>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted xl:flex-nowrap xl:whitespace-nowrap">
              {TRADE_LABEL[trade]}, {area}
              {claims247 && <PromiseTag />}
            </p>
            {/* What the columns that a narrow screen leaves out would have said. */}
            <p className="text-sm text-muted max-md:hidden lg:hidden">{website ?? "No website"}</p>
            <div className="mt-1.5 text-sm md:hidden">
              {call && <CallResult call={call} />}
              <p className="mt-0.5 text-muted">
                {plural(reviewCount, "review")} at {sayRating(rating)}
                {website === null && ", no website"}
              </p>
            </div>
          </div>
        </div>
      </Td>
      <Td id={`${id}-call`} className="max-md:hidden">
        {call ? <CallResult call={call} /> : <span className="text-muted">Not called yet</span>}
      </Td>
      <Td className={cn("text-sm max-lg:hidden", website === null && "text-muted")}>
        {website === null ? "No website" : <Address website={website} />}
      </Td>
      <Td align="right" className="max-md:hidden">
        {count(reviewCount)}
        <span className="block text-sm whitespace-nowrap text-muted">{sayRating(rating)}</span>
      </Td>
      <Td align="right" className="max-md:align-top">
        <span id={`${id}-score`} className="font-display text-2xl font-bold">
          {score}
        </span>
        {stage !== "to_contact" && <StageTag stage={stage} className="mt-0.5 flex justify-end" />}
      </Td>
    </Tr>
  );
});

function CallResult({ call }: { call: TestCall }) {
  return (
    <>
      <p className="flex items-center gap-2 whitespace-nowrap">
        <Lamp tone={TEST_RESULT_LAMP[call.result]} size="sm" />
        {sayResult(call)}
      </p>
      <p className="pl-4 text-sm whitespace-nowrap text-muted">
        {formatDay(call.at)} <span className="font-mono text-xs">{formatTime(call.at)}</span>
      </p>
    </>
  );
}

/** The promise that makes a missed call worse. Orange, like everything after hours. */
function PromiseTag() {
  return (
    <span className="rounded-xs border border-hivis-700 px-1 text-xs leading-[1.3] font-medium text-hivis-700">
      <span className="sr-only">Advertises </span>24/7
    </span>
  );
}

/** Breaks before the ending when there is no room, not in the middle of the shop's name. */
export function Address({ website }: { website: string }) {
  const dot = website.lastIndexOf(".");
  return (
    <span className="wrap-anywhere">
      {website.slice(0, dot)}
      <wbr />
      {website.slice(dot)}
    </span>
  );
}
