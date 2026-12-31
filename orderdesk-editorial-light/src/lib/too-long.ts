/** More lines than anybody goes through one by one, and as many as a browser shows without a wait. */
export const MOST_LINES = 1_500;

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
