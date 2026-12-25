import type { ExpectedLine } from "@/lib/types";

/**
 * One line of an answer key: the words exactly as written, the item a good
 * counter person would pull, and the count in that item's selling unit.
 */
export const line = (
  text: string,
  skuId: string | null,
  qty: number,
  more: Omit<ExpectedLine, "text" | "skuId" | "qty"> = {},
): ExpectedLine => ({ text, skuId, qty, ...more });
