import { SCENARIOS } from "@/lib/sim/data";
import type { Input, ScenarioId } from "@/lib/sim/types";
import { decodeShared, type Shared } from "./link";
import { lineFor } from "./outcome";
import { splitLine } from "./scene";
import { storyOf, type Story } from "./story";

/*
 * A link, opened: the conversation worked out again, and the words the page, its
 * title and its picture say about it.
 */

export type Opened = Shared & {
  story: Story;
  /** "2 texts. Dinner for four, booked." */
  line: string;
  /** For the browser tab: "Dinner for four, booked". */
  title: string;
  description: string;
  /** Something the reader could send to get a conversation like it. */
  next: { text: string; scenario?: ScenarioId };
};

/** Their words as the end of a sentence: shortened if they go on, and with a full stop if they didn't bother. */
function quote(text: string): string {
  const plain = text.replace(/\s+/g, " ").trim();
  const short = plain.length <= 80 ? plain : `${plain.slice(0, 79).trimEnd()}…`;
  return `“${short}${/[.?!…]$/.test(short) ? "" : "."}”`;
}

/** Their own opener, unless it's too long for one line or had something masked in it. */
function nextFor(inputs: Input[]): Opened["next"] {
  const first = inputs.find((i) => i.t === "text");
  if (first && first.text.length <= 48 && !/@|\d{4}|\n/.test(first.text)) return { text: first.text, scenario: first.scenario };
  return { text: SCENARIOS.dinner.text, scenario: "dinner" };
}

/** Null when the link is damaged, made up, or from a version that doesn't exist. */
export async function openShared(data: string): Promise<Opened | null> {
  const shared = await decodeShared(data);
  if (!shared) return null;
  const story = storyOf(shared.base, shared.inputs);
  const first = story.messages.find(({ message }) => message.from === "me" && message.kind === "text")?.message;
  if (first?.kind !== "text") return null;
  const line = lineFor(story.exchanges, story.turns);
  const outcome = splitLine(line)[1];
  return {
    ...shared,
    story,
    line,
    title: outcome.replace(/\.$/, "") || "A conversation with TextPilot",
    description: `It started with ${quote(first.text)} Watch the whole conversation, then text it yourself.`,
    next: nextFor(shared.inputs),
  };
}
