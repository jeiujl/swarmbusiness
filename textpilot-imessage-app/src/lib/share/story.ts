import { SCENARIOS } from "@/lib/sim/data";
import type { Input, Message, SimTime } from "@/lib/sim/types";
import { publicLog } from "./clean";
import { exchangesOf, inputsOf, type Exchange } from "./exchange";
import { trace, type Turn } from "./trace";

/** A visitor's thread, cleaned for strangers and split into separate errands. */
export type Story = {
  base: SimTime;
  inputs: Input[];
  turns: Turn[];
  exchanges: Exchange[];
  /** Everything said since the greeting, as it stands at the end. */
  messages: { message: Message; exchange: number }[];
};

export function storyOf(base: SimTime, log: Input[]): Story {
  const inputs = publicLog(base, log);
  const turns = trace(base, inputs);
  const exchanges = exchangesOf(base, inputs, turns);
  const home = new Map<string, number>();
  exchanges.forEach((e, i) => {
    for (const at of e.own) for (const h of turns[at].happenings) if (h.do === "add") home.set(h.message.id, i);
  });
  const last = turns.at(-1)?.after.messages ?? [];
  const messages = last.flatMap((message) => {
    const exchange = home.get(message.id);
    return exchange === undefined ? [] : [{ message, exchange }];
  });
  return { base, inputs, turns, exchanges, messages };
}

/** Shown before the visitor has done anything, and labelled as a sample wherever it appears. */
export const sampleStory = (base: SimTime): Story =>
  storyOf(base, [
    { t: "text", text: SCENARIOS.dinner.text, scenario: "dinner" },
    { t: "text", text: "Book it" },
  ]);

/** What a picture shows: some of the messages, in the order they were said. */
export type Pick = ReadonlySet<string>;

/** The errands a pick touches. The count, the line and the link always cover all of each one. */
export function exchangesIn(story: Story, pick: Pick): Exchange[] {
  const touched = new Set(story.messages.filter((m) => pick.has(m.message.id)).map((m) => m.exchange));
  return story.exchanges.filter((_, i) => touched.has(i));
}

/** The inputs that replay it, and nothing else the visitor said. */
export function inputsFor(story: Story, pick: Pick): Input[] {
  const wanted = new Set(inputsOf(exchangesIn(story, pick)));
  return publicLog(story.base, story.inputs, (i) => wanted.has(i));
}
