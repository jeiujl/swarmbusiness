"use client";

import { useMemo, useState } from "react";
import { SearchList } from "@/components/ui";
import type { BookIndex } from "@/lib/book";
import { unitMoney } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import { searchItems, type ItemHit } from "@/lib/search";
import type { Sku, WorkingLine } from "@/lib/types";
import { ItemName } from "./item-name";

/** The items it may well be, then whatever the same words find. */
function startWith(book: BookIndex, likely: string[], words: string): ItemHit[] {
  const first = likely.flatMap((id): ItemHit[] => {
    const sku = book.sku(id);
    return sku ? [{ sku, via: null }] : [];
  });
  return [...first, ...searchItems(book, words).filter(({ sku }) => !likely.includes(sku.id))];
}

/** The whole catalog, with stock and price as this account would get them. */
export function ItemSearch({
  label,
  book,
  words = "",
  likely = [],
  currentId,
  asLine,
  onPick,
}: {
  label: string;
  book: BookIndex;
  /** Their own words, which are the best first question. */
  words?: string;
  /** Items to show before anyone types. */
  likely?: string[];
  currentId?: string;
  /** The line as it would be with this item on it. */
  asLine: (skuId: string) => WorkingLine;
  onPick: (sku: Sku) => void;
}) {
  const [started] = useState(() => startWith(book, likely, words));
  // Words that find nothing are only in the way.
  const [query, setQuery] = useState(started.length > 0 ? words : "");
  const hits = useMemo(() => (query === words ? started : searchItems(book, query)), [book, query, words, started]);

  return (
    <SearchList
      label={label}
      placeholder="Part number, or a few words and sizes"
      query={query}
      onQuery={setQuery}
      items={hits}
      itemKey={({ sku }) => sku.id}
      isCurrent={({ sku }) => sku.id === currentId}
      onPick={({ sku }) => onPick(sku)}
      empty={query.trim() ? "Nothing in the catalog matches that. Try fewer words, or part of the number." : "Search by part number, maker, size or what the trade calls it."}
      className="rounded-control border border-edge bg-paper"
    >
      {({ sku, via }) => {
        const as = asLine(sku.id);
        return (
          <span className="flex items-start justify-between gap-4">
            <span className="min-w-0">
              <ItemName item={sku} wrap />
              {via ? <span className="block text-small text-ink-2">Found as {via}</span> : null}
            </span>
            <span className="shrink-0 text-right text-small">
              <span className="block">{unitMoney(as.unitPrice)}</span>
              <span className={as.stock!.short > 0 ? "text-check" : "text-ink-2"}>{stockLabel(as.stock!)}</span>
            </span>
          </span>
        );
      }}
    </SearchList>
  );
}
