"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { memo, type MouseEvent, type ReactNode } from "react";
import {
  CONSENT,
  ContactLink,
  kindLabel,
  LeadValue,
  NeedsPerson,
  ResponseTime,
  StageBadge,
  TimeAgo,
  visitLabel,
} from "@/components/lead";
import { useNow } from "@/lib/hooks";
import type { Sort } from "@/lib/query";
import { ROUTES } from "@/lib/routes";
import { useVertical } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { cn } from "@/lib/utils";
import { type ColumnKey, type ContactRow, nextSort, whereabouts } from "./contact-rows";
import { Tags } from "./tags";

const CELL = "border-b px-2 py-1 align-top first:pl-3 last:pr-3";

function VisitWhen({ at }: { at: number }) {
  return <span className="truncate">{visitLabel(at, useNow())}</span>;
}

/** The one thing to know next about them, under where they stand. */
function NextThing({ lead, visitAt }: ContactRow) {
  if (lead.needsHuman) return <NeedsPerson isMark reason={lead.needsHuman} />;
  if (lead.kind !== "lead") return null;
  if (lead.stage === "lost") return <span className="truncate">{lead.lostReason}</span>;
  return visitAt === null ? null : <VisitWhen at={visitAt} />;
}

const Row = memo(function Row({ lead, visitAt }: { lead: Lead; visitAt: number | null }) {
  const { lexicon } = useVertical();
  const router = useRouter();
  const href = ROUTES.contact(lead.id);
  /* The name is the link. The rest of the row only makes it easier to hit with a mouse. */
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest("a") || window.getSelection()?.toString()) return;
    if (event.metaKey || event.ctrlKey) window.open(href, "_blank", "noopener");
    else router.push(href);
  };
  return (
    <tr
      data-testid={`contact-row-${lead.id}`}
      onClick={onClick}
      onPointerEnter={() => router.prefetch(href)}
      className="h-11 cursor-pointer scroll-mt-20 -outline-offset-2 outline-white/75 hover:bg-hover has-[a:focus-visible]:bg-hover has-[a:focus-visible]:outline-2"
    >
      <th scope="row" className={cn(CELL, "text-left font-normal")}>
        <ContactLink leadId={lead.id} className="block truncate font-medium outline-hidden">
          {lead.name}
        </ContactLink>
        <span className="flex h-4 items-center gap-1.5 text-xs text-ink-3">
          <Tags tags={lead.tags} />
          <span className="truncate">{whereabouts(lead)}</span>
        </span>
      </th>
      <td className={cn(CELL, "whitespace-nowrap")}>
        <span className="num cursor-text text-ink-2">{lead.phone}</span>
        {!CONSENT[lead.textConsent].allowed && (
          <span className="block text-xs text-ink-3">{CONSENT[lead.textConsent].label}</span>
        )}
      </td>
      <td className={CELL}>
        <span className="line-clamp-2 leading-4.5 text-ink-2">{lead.need}</span>
      </td>
      <td className={CELL}>
        {lead.kind === "lead" ? (
          <StageBadge stage={lead.stage} className="flex" />
        ) : (
          <span className="block truncate text-ink-2">{kindLabel(lead.kind, lexicon)}</span>
        )}
        <span className="flex text-xs text-ink-3">
          <NextThing lead={lead} visitAt={visitAt} />
        </span>
      </td>
      <td className={cn(CELL, "text-right")}>
        {(lead.kind === "lead" || lead.value > 0) && (
          <LeadValue
            lead={lead}
            className="line-clamp-2 [&>span]:block [&>span:last-child:not(:first-child)]:truncate"
          />
        )}
      </td>
      <td className={cn(CELL, "text-right")}>
        <ResponseTime lead={lead} />
      </td>
      <td className={cn(CELL, "text-right whitespace-nowrap text-ink-2 tabular-nums")}>
        <TimeAgo at={lead.lastActivityAt} />
      </td>
    </tr>
  );
});

/** Sorts by its column. The arrow only shows on the column in use, or while pointing at it. */
function Heading({
  column,
  sort,
  onSort,
  isRight = false,
  className,
  children,
}: {
  column?: ColumnKey;
  sort: Sort;
  onSort: (sort: Sort) => void;
  /** Numbers line up on the right, and so does their heading. */
  isRight?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const frame = cn(
    "sticky top-12 z-10 border-b bg-canvas px-2 py-0 text-xs font-medium text-ink-2 first:pl-3 last:pr-3",
    isRight ? "text-right" : "text-left",
    className,
  );
  if (!column) {
    return (
      <th scope="col" className={frame}>
        {children}
      </th>
    );
  }
  const isOn = sort.key === column;
  const { direction } = isOn ? sort : nextSort(sort, column);
  const Arrow = direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={isOn ? (direction === "asc" ? "ascending" : "descending") : undefined}
      className={frame}
    >
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, column))}
        className={cn(
          "group -mx-1.5 inline-flex min-h-8 items-center gap-1 rounded-sm px-1.5 text-inherit hover:text-ink pointer-coarse:min-h-10",
          isOn && "text-ink",
          isRight && "flex-row-reverse text-right",
        )}
      >
        {children}
        <Arrow
          aria-hidden
          className={cn(
            "size-3 shrink-0",
            !isOn && "opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60",
          )}
          strokeWidth={2}
        />
      </button>
    </th>
  );
}

export function ContactTable({
  rows,
  sort,
  onSort,
}: {
  rows: ContactRow[];
  sort: Sort;
  onSort: (sort: Sort) => void;
}) {
  const { valueLabel } = useVertical().lexicon;
  const heading = { sort, onSort };
  return (
    /* Wider than the page's text by a cell's padding, so names line up with the title. */
    <table className="-mx-3 w-[calc(100%+1.5rem)] table-fixed border-separate border-spacing-0 text-sm">
      <caption className="sr-only">Contacts</caption>
      <thead>
        <tr>
          <Heading {...heading} column="name" className="w-[19%]">
            Name
          </Heading>
          <Heading {...heading} className="w-32">
            Phone
          </Heading>
          <Heading {...heading}>Need</Heading>
          <Heading {...heading} column="stage" className="w-40">
            Stage
          </Heading>
          <Heading {...heading} isRight column="value" className="w-32">
            {valueLabel}
          </Heading>
          <Heading {...heading} isRight column="response" className="w-32">
            First response
          </Heading>
          <Heading {...heading} isRight column="activity" className="w-28">
            Last activity
          </Heading>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ lead, visitAt }) => (
          <Row key={lead.id} lead={lead} visitAt={visitAt} />
        ))}
      </tbody>
    </table>
  );
}
