"use client";

import { Bookmark, FileText } from "lucide-react";
import Link from "next/link";
import { writeSelection } from "@/components/studio/selection-link";
import { Checkbox, cn, IconButton } from "@/components/ui";
import { USES, VIABILITY_LABELS } from "@/lib/catalog";
import * as format from "@/lib/format";
import type { LeaderboardScope, RankedRow } from "@/lib/report/leaderboard-view";
import { useUiStore } from "@/lib/state";
import type { Viability } from "@/lib/types";

/** What the table and the phone list share. */

export function rowKey({ vacancyId, use }: RankedRow): string {
  return `${vacancyId}/${use}`;
}

/** "241 storefronts", or "1,235 pairs" when a storefront can be listed more than once. */
export function countRows(count: number, scope: LeaderboardScope): string {
  return format.plural(count, scope === "best" ? "storefront" : "pair");
}

/** Opens the storefront on the map, with this business type in focus. */
export function StorefrontLink({
  row,
  className,
  children = row.address,
}: {
  row: RankedRow;
  className?: string;
  /** The start of the address, where the rest stands elsewhere. */
  children?: string;
}) {
  const selection = {
    vacancyId: row.vacancyId,
    neighborhoodId: row.neighborhoodId,
    activeUse: row.isBestFit ? null : row.use,
  };
  return (
    <Link
      href={`/${writeSelection("", selection)}`}
      title="Open on the map"
      aria-label={children === row.address ? undefined : row.address}
      className={cn("underline-offset-3 hover:underline", className)}
    >
      {children}
    </Link>
  );
}

/** "9,600 sq ft at $29.00" */
export function spaceFacts(row: RankedRow): string {
  return `${format.sqft(row.sqft)} at ${format.moneyPsf(row.askingRentPsf)}`;
}

export function fitLabel(row: RankedRow, scope: LeaderboardScope): string {
  const fit = VIABILITY_LABELS[row.viability];
  return scope === "pairs" && row.isBestFit ? `Best here, ${fit.toLowerCase()}` : fit;
}

/** A type that can pay no rent at all has no uplift to show. */
export function rentUplift(row: RankedRow): string {
  return row.rentUplift <= -1 ? "No rent" : format.percentChange(row.rentUplift);
}

/** The same tones as the marks on the map. */
const FIT_FILL: Record<Viability, string> = {
  strong: "bg-signal",
  workable: "bg-signal-soft",
  weak: "bg-rule-strong",
  blocked: "bg-rule-strong",
};

export function ScoreBar({ row, className }: { row: RankedRow; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("block h-1.5 forced-color-adjust-none", className)}>
      <span
        className={cn("block h-full", FIT_FILL[row.viability])}
        style={{ width: `${row.opportunity}%` }}
      />
    </span>
  );
}

/** Picks a row for the export. The box keeps to the margin while its target reaches past it. */
export function PickBox({
  row,
  picked,
  onPick,
}: {
  row: RankedRow;
  picked: boolean;
  onPick: (row: RankedRow, picked: boolean) => void;
}) {
  return (
    <Checkbox
      checked={picked}
      onChange={(checked) => onPick(row, checked)}
      className="-mx-1 w-6 justify-center pointer-coarse:-mx-3.5 pointer-coarse:w-11"
    >
      <span className="sr-only">
        Select {row.address}, {USES[row.use].label}
      </span>
    </Checkbox>
  );
}

export function SaveButton({ row }: { row: RankedRow }) {
  const saved = useUiStore((state) => state.shortlist.includes(row.vacancyId));
  const toggleShortlist = useUiStore((state) => state.toggleShortlist);
  return (
    <IconButton
      size="sm"
      label={`Save ${row.address} to the shortlist`}
      pressed={saved}
      onClick={() => toggleShortlist(row.vacancyId)}
    >
      <Bookmark size={15} aria-hidden="true" className={cn(saved && "fill-current")} />
    </IconButton>
  );
}

export function BriefLink({ row }: { row: RankedRow }) {
  return (
    <Link
      href={`/brief/${encodeURIComponent(row.vacancyId)}`}
      aria-label={`Open the brief for ${row.address}`}
      title={`Open the brief for ${row.address}`}
      className="relative inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-ink-2 transition-colors duration-100 hover:bg-hover hover:text-ink active:bg-pressed pointer-coarse:after:absolute pointer-coarse:after:-inset-2"
    >
      <FileText size={15} aria-hidden="true" />
    </Link>
  );
}
