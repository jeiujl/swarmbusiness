/**
 * The measures of a quote on US Letter, in points. The PDF, the HTML file and
 * the sheet on screen all use these, and quote-layout.ts reckons with them.
 */

export const PAGE = {
  width: 612,
  height: 792,
  top: 36,
  bottom: 28,
  side: 45,
  /** Kept free on every page, in case a renderer rounds up. */
  slack: 8,
} as const;

export const CONTENT = PAGE.width - 2 * PAGE.side;

/** The columns beside the item, which gets the rest. A number that needs more room takes it. */
export const COLUMN = {
  position: 20,
  /** At most: what its texts do not need goes to the item too. */
  availability: 110,
  qty: 34,
  uom: 28,
  price: 48,
  extended: 54,
} as const;
export type Columns = Record<keyof typeof COLUMN | "item", number>;

/** Between a quantity and its unit, inside the unit column. */
export const UOM_GAP = 5;
/** Space between a text column and the next one. */
export const GUTTER = 8;

export const TEXT = { size: 9, line: 12, strong: 9.75, title: 16 } as const;
export const ROW = { pad: 5, rule: 0.75 } as const;

/** The seller on the left, and what this is on the right: a title and up to three lines. */
export const LETTERHEAD = { seller: 320, about: 190, name: 20, logo: 42, gap: 10, rule: 1.5 } as const;
export const PARTY = { width: CONTENT / 3, label: 13, gap: 12 } as const;
export const STRIP = { padX: 7, padY: 4.5, gap: 12 } as const;
export const TABLE_HEAD = 20;
export const RUNNING_HEAD = 30;
export const FOOTER = 24;

/** The block under the table: notes on the left, totals on the right. */
export const CLOSING = {
  gap: 9,
  notes: 298,
  noteGap: 3,
  totals: 210,
  totalsLine: 14,
  totalGap: 3,
  totalLine: 22,
} as const;

/** Where the customer signs. */
export const SIGN = { height: 42, gap: 12, po: 160, widestPo: 230, date: 120 } as const;

/** A heading among the rows: the customer's own over some of the lines, and ours over what is not quoted. */
export const ROW_HEADING = 21;
