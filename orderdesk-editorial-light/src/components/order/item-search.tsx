"use client";

import { useMemo, useState } from "react";
import { SearchList } from "@/components/ui";
import { money } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import { searchItems } from "@/lib/search";
import { pickItem } from "./actions";
import { ItemName } from "./item-name";
import { itemWords, whatIf, type LineView } from "./line-view";

/** The whole catalog, with stock and price as this account would get them. */
export function ItemSearch({ view, onDone }: { view: LineView; onDone: () => void }) {
  const { book } = view.ctx;
  // Their own words are the best first question. When those find nothing, start empty.
  const [query, setQuery] = useState(() => {
    const words = itemWords(view.read);
    return searchItems(book, words, 1).length > 0 ? words : "";
  });
  const hits = useMemo(() => searchItems(book, query), [book, query]);

  return (
    <SearchList
      label={`Item for line ${view.n}`}
      placeholder="Part number, or a few words and sizes"
      query={query}
      onQuery={setQuery}
      items={hits}
      itemKey={({ sku }) => sku.id}
      isCurrent={({ sku }) => sku.id === view.line.sku?.id}
      onPick={({ sku }) => {
        pickItem(view, sku.id);
        onDone();
      }}
      empty={query.trim() ? "Nothing in the catalog matches that. Try fewer words, or part of the number." : "Search by part number, maker, size or what the trade calls it."}
      className="rounded-control border border-edge bg-paper"
    >
      {({ sku, via }) => {
        const as = whatIf(view, { skuId: sku.id });
        return (
          <span className="flex items-start justify-between gap-4">
            <span className="min-w-0">
              <ItemName item={sku} wrap />
              {via ? <span className="block text-small text-ink-2">Found as {via}</span> : null}
            </span>
            <span className="shrink-0 text-right text-small">
              <span className="block">{money(as.unitPrice)}</span>
              <span className={as.stock!.short > 0 ? "text-check" : "text-ink-2"}>{stockLabel(as.stock!)}</span>
            </span>
          </span>
        );
      }}
    </SearchList>
  );
}
