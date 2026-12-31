import type { BranchId, Sku, StockCheck } from "@/lib/types";

/**
 * One order, one shelf. What a line takes of an item is gone for the lines after
 * it, so the same stock is never promised twice.
 */
export interface Shelf {
  /** What line n takes now. Null when it takes nothing from us. */
  put: (n: number, takes: { skuId: string; qty: number } | null) => void;
  /** What the lines before line n take of an item. */
  before: (skuId: string, n: number) => StockCheck["taken"];
  /** How many all other lines take. A substitute gets what nobody else on the order asks for. */
  others: (skuId: string, n: number) => number;
}

export function emptyShelf(): Shelf {
  /** By item: which lines take it and how many, in the order of the lines. An order can have 1,500 of them. */
  const takes = new Map<string, { n: number; qty: number }[]>();
  const itemOf = new Map<number, string>();
  return {
    put(n, now) {
      const was = itemOf.get(n);
      if (was) takes.set(was, takes.get(was)!.filter((one) => one.n !== n));
      if (!now) return void itemOf.delete(n);
      itemOf.set(n, now.skuId);
      const rows = takes.get(now.skuId) ?? [];
      const at = rows.findLastIndex((one) => one.n < n) + 1;
      rows.splice(at, 0, { n, qty: now.qty });
      takes.set(now.skuId, rows);
    },
    before(skuId, n) {
      const lines: number[] = [];
      let qty = 0;
      for (const one of takes.get(skuId) ?? []) {
        if (one.n >= n) break;
        lines.push(one.n);
        qty += one.qty;
      }
      return lines.length > 0 ? { qty, lines } : undefined;
    },
    others: (skuId, n) => (takes.get(skuId) ?? []).reduce((all, one) => (one.n === n ? all : all + one.qty), 0),
  };
}

/** The item with what is left of it once so many are set aside. The branch that ships gives first. */
export function leftOf(sku: Sku, branch: BranchId, gone = 0): Sku {
  if (gone === 0) return sku;
  const stock = { ...sku.stock };
  let open = gone;
  for (const id of [branch, ...(Object.keys(stock) as BranchId[]).filter((one) => one !== branch)]) {
    const from = Math.min(stock[id], open);
    stock[id] -= from;
    open -= from;
  }
  return { ...sku, stock };
}
