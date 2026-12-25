import type { SegmentId } from "../../../src/lib/types";

/** Complete shop names, written by hand and used at most once each. */
export type NameBank = Partial<Record<SegmentId, readonly string[]>>;

export interface Community {
  /** Family names for practices, trades and shops named after their owner. */
  surnames: readonly string[];
  /** First names, as in "Lurdes's Alterations". */
  given: readonly string[];
  names: NameBank;
}
