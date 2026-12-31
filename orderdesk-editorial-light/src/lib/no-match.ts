import type { Issue } from "@/lib/types";

/** Why a line has no item. */
export type NoMatch =
  /** They point at something without naming it: "2 of these". */
  | "unsaid"
  /** They mean something they bought before: "same as last time". */
  | "earlier"
  /** It is in a file that nobody could read. */
  | "unread"
  /** Several items fit, or nothing is quite it. Either way the closest are worth a look. */
  | "near"
  /** We do not carry it. */
  | "none";

/** The engine says which in words. tests/unit/no-match.test.ts holds the two together. */
const SAID: [RegExp, NoMatch][] = [
  // First, because a file may have any name.
  [/could not read/, "unread"],
  [/order from before/, "earlier"],
  [/closest|items fit/, "near"],
  [/do not say/, "unsaid"],
];

const saidIn = ({ issues }: { issues: Issue[] }): string | undefined =>
  issues.find(({ code }) => code === "no-match")?.message;

/** Null when the line has an item. */
export function noMatchOf(line: { issues: Issue[] }): NoMatch | null {
  const said = saidIn(line);
  if (!said) return null;
  return SAID.find(([words]) => words.test(said))?.[1] ?? "none";
}

/** Their words name no item at all, so there is nothing to look for in them. */
export function namesNothing(line: { issues: Issue[] }): boolean {
  const why = noMatchOf(line);
  return why === "unsaid" || why === "earlier" || why === "unread";
}

/** What the engine says of a line without an item, beside this many items to pick from. Only the screen knows how many it lists. */
export const saidBeside = (message: string, listed: number): string =>
  listed > 1 ? message : message.replace(/ The closest ones are listed\./, listed === 1 ? " The closest one is listed." : "");

/** "10 contactors": all of it fits, on more items than one. */
export const fitsSeveral = (line: { issues: Issue[] }): boolean => /items fit/.test(saidIn(line) ?? "");

/** Only the person who wrote it can say which item they mean. That is not the same as something we do not carry. */
export const isUnclear = (line: { issues: Issue[] }): boolean => namesNothing(line) || fitsSeveral(line);
