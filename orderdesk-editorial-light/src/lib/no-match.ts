import type { Issue } from "@/lib/types";

/** Why a line has no item. */
export type NoMatch =
  /** They point at something without naming it: "2 of these". */
  | "unsaid"
  /** They mean something they bought before: "same as last time". */
  | "earlier"
  /** Nothing is quite it, and the closest items are worth a look. */
  | "near"
  /** We do not carry it. */
  | "none";

/** The engine says which in words. tests/unit/no-match.test.ts holds the two together. */
const SAID: [RegExp, NoMatch][] = [
  [/do not say/, "unsaid"],
  [/order from before/, "earlier"],
  [/closest/, "near"],
];

/** Null when the line has an item. */
export function noMatchOf({ issues }: { issues: Issue[] }): NoMatch | null {
  const issue = issues.find(({ code }) => code === "no-match");
  if (!issue) return null;
  return SAID.find(([words]) => words.test(issue.message))?.[1] ?? "none";
}

/** Only the person who wrote it can say which item they mean. That is not the same as something we do not carry. */
export function isUnclear(line: { issues: Issue[] }): boolean {
  const why = noMatchOf(line);
  return why === "unsaid" || why === "earlier";
}
