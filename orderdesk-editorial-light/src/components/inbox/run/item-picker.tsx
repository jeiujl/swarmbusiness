"use client";

import { useMemo, useState } from "react";
import { ItemName } from "@/components/order/item-name";
import { itemWords, type LineView } from "@/components/order/line-view";
import { Dialog, SearchList } from "@/components/ui";
import { unitMoney } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import { searchItems } from "@/lib/search";
import { pick, type Choice } from "./questions";

/** The whole catalog, for a line that is none of the items we thought of. */
export function ItemPicker({
  view,
  open,
  onClose,
  onPick,
}: {
  view: LineView;
  open: boolean;
  onClose: () => void;
  onPick: (choice: Choice) => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} width="md" title="Find the item" description={`For "${itemWords(view.read)}"`}>
      <Search view={view} onPick={onPick} />
    </Dialog>
  );
}

function Search({ view, onPick }: { view: LineView; onPick: (choice: Choice) => void }) {
  const { book } = view.ctx;
  // Their own words are the best first question. When those find nothing, start empty.
  const [query, setQuery] = useState(() => {
    const words = itemWords(view.read);
    return searchItems(book, words, 1).length > 0 ? words : "";
  });
  const hits = useMemo(
    () => searchItems(book, query).map(({ sku, via }) => ({ sku, via, choice: pick(view, sku) })),
    [book, query, view],
  );

  return (
    <SearchList
      label="Item"
      placeholder="Part number, or a few words and sizes"
      query={query}
      onQuery={setQuery}
      items={hits}
      itemKey={({ sku }) => sku.id}
      isCurrent={({ sku }) => sku.id === view.line.sku?.id}
      onPick={({ choice }) => onPick(choice)}
      empty={
        query.trim()
          ? "Nothing in the catalog matches that. Try fewer words, or part of the number."
          : "Search by part number, maker, size or what the trade calls it."
      }
      className="h-96 max-h-[60dvh] rounded-control border border-edge"
      listClassName="max-h-none! flex-1"
    >
      {({ sku, via, choice }) => (
        <span className="flex items-start justify-between gap-4">
          <span className="min-w-0">
            <ItemName item={sku} wrap />
            {via ? <span className="block text-small text-ink-2">Found as {via}</span> : null}
          </span>
          <span className="shrink-0 text-right text-small">
            <span className="block">{unitMoney(choice.after!.unitPrice)}</span>
            <span className={choice.after!.stock!.short > 0 ? "text-check" : "text-ink-2"}>
              {stockLabel(choice.after!.stock!)}
            </span>
          </span>
        </span>
      )}
    </SearchList>
  );
}
