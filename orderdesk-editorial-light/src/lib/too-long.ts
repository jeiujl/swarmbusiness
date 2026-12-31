/** More lines than anybody goes through one by one, and as many as a browser shows without a wait. */
export const MOST_LINES = 1_500;

/** A price list, most likely: every row of one has a number in it. Nobody could go through it as one order. */
export const isPriceList = (text: string): boolean => text.split("\n").filter((row) => /\d/.test(row)).length > MOST_LINES;
/** Why a file like that is left out, for the row that stands in for it. */
export const MORE_ROWS = `more than ${MOST_LINES.toLocaleString("en-US")} rows`;

export interface TooLong {
  title: string;
  help: string;
}

/** Why a request with this many lines is not taken in as one order. Null when it is. */
export function tooLong(lines: number): TooLong | null {
  if (lines <= MOST_LINES) return null;
  const [has, most] = [lines, MOST_LINES].map((count) => count.toLocaleString("en-US"));
  return {
    title: `This has ${has} lines. One order takes up to ${most}.`,
    help: "Keep the part they want to order, or read it in several goes.",
  };
}
