import { describe, expect, it } from "vitest";
import { simulate } from "@/lib/sim/simulate";
import type { Input, Message } from "@/lib/sim/types";
import { handled } from "@/lib/sim/world";
import { standing } from "../exchange";
import { bestOf, lineFor, outcomeOf, presentable } from "../outcome";
import { replayOf } from "../replay";
import { inputsFor, sampleStory, storyOf } from "../story";
import { trace } from "../trace";
import { base, preset, STORIES, t } from "./stories";

const lineOf = (inputs: Input[]) => {
  const story = storyOf(base, inputs);
  return lineFor(story.exchanges, story.turns);
};
/** What was said and shown, without the ids. */
const gist = (messages: Message[]) => messages.map((m) => (m.kind === "card" ? m.card : m.kind === "photo" ? m.photo : m.text));

describe("following a conversation", () => {
  it("ends up exactly where the simulator does", () => {
    for (const [id, inputs] of Object.entries(STORIES)) expect(trace(base, inputs).at(-1)!.after, id).toEqual(simulate(base, inputs));
  });

  it("keeps an errand and its answer together, and separate errands apart", () => {
    const own = (id: string) => storyOf(base, STORIES[id]).exchanges.map((e) => e.own);
    expect(own("dinner")).toEqual([[0, 1]]);
    expect(own("two")).toEqual([[0, 1], [2, 3]]);
    expect(own("five")).toEqual([[0, 1], [2, 3], [4, 5], [6, 7], [8]]);
  });

  it("plays one errand on its own just as it went the first time", () => {
    const story = storyOf(base, STORIES.five);
    story.exchanges.forEach((_, i) => {
      const then = story.messages.filter((m) => m.exchange === i);
      const again = storyOf(base, inputsFor(story, new Set(then.map((m) => m.message.id))));
      const words = (list: Message[]) => gist(list.filter((m) => m.kind !== "marker"));
      expect(words(again.messages.map((m) => m.message))).toEqual(words(then.map((m) => m.message)));
    });
  });

  it("brings along what an answer depends on", () => {
    const story = storyOf(base, STORIES.cancelled);
    const last = story.exchanges.length - 1;
    const pick = new Set(story.messages.filter((m) => m.exchange === last).map((m) => m.message.id));
    expect(inputsFor(story, pick)).toEqual(STORIES.cancelled);
  });
});

describe("what it says got done", () => {
  it.each([
    ["dinner", "2 texts. Dinner for four, booked."],
    ["held", "1 text. A table for four, on hold."],
    ["eight", "2 texts. Dinner for eight, booked."],
    ["flight", "2 texts. New York, $94 cheaper."],
    ["receipt", "2 texts. Jake paid."],
    ["lunch", "1 text. Lunch with Ana, on the calendar."],
    ["cancelled", "2 texts. Lunch with Ana, off the calendar."],
    ["sam", "2 texts. Sam knows."],
    ["two", "4 texts. Dinner and a flight, handled."],
  ])("%s", (id, line) => expect(lineOf(STORIES[id])).toBe(line));

  it("counts what anyone can count on the poster", () => {
    const { texts, done } = handled(simulate(base, STORIES.five));
    expect(lineOf(STORIES.five)).toBe(`${texts} texts. Five things done.`);
    // The page's own count goes by the bookkeeping, so this one never claims more.
    expect(done).toBeGreaterThanOrEqual(5);
  });

  it("only calls something handled when there’s nothing left to do", () => {
    expect(lineOf([preset("dinner"), preset("flight")])).toBe("2 texts. Dinner and a flight, under way.");
    expect(lineOf([...STORIES.dinner, preset("flight")])).toBe("3 texts. Dinner for four, booked.");
    expect(lineOf([...STORIES.dinner, preset("flight"), ...STORIES.receipt])).toBe("5 texts. Dinner and the bill, handled.");
    expect(lineOf([...STORIES.dinner, preset("briefing")])).toBe("3 texts. Dinner and the day, handled.");
  });

  it("claims nothing when nothing got done", () => {
    expect(lineOf([t("lol")])).toBe("1 text.");
    expect(lineOf([t("asdf qwer zxcv")])).toBe("1 text.");
  });
});

describe("errands as things stand now", () => {
  const still = (inputs: Input[]) => {
    const { exchanges, turns } = storyOf(base, inputs);
    return standing(exchanges, turns).map((e) => exchanges.indexOf(e));
  };

  it("leaves out what was undone later", () => {
    expect(still(STORIES.cancelled)).toEqual([1]);
    // Cancelling the flight ends the errand it began in. The ticket goes back to being a price, so nothing claims it's booked.
    expect(still([...STORIES.flight, t("cancel my flight")])).toEqual([0]);
    expect(still([t("Remember I'm allergic to shellfish"), t("forget that I'm allergic to shellfish")])).toEqual([1]);
  });

  it("keeps what only came up again", () => {
    expect(still([...STORIES.dinner, preset("briefing")])).toEqual([0, 1]);
    expect(still([...STORIES.dinner, t("remind me an hour before dinner")])).toEqual([0, 1]);
    expect(still(STORIES.memory)).toEqual([0, 1]);
  });
});

describe("the one to show first", () => {
  const best = (inputs: Input[]) => {
    const story = storyOf(base, inputs);
    return outcomeOf(bestOf(story.exchanges, story.turns)!, story.turns).text;
  };

  it("never says booked once it's been called off", () => {
    expect(best([...STORIES.flight, t("cancel my flight")])).toBe("New York, called off.");
    expect(best([preset("flight"), t("no thanks")])).toBe("New York, $94 cheaper.");
    expect(best([...STORIES.dinner, t("cancel dinner")])).not.toMatch(/booked/i);
  });

  it("is one that ended in something done", () => {
    expect(best([...STORIES.dinner, t("lol"), t("20% tip on 84")])).toBe("Dinner for four, booked.");
    expect(best([t("What's on tomorrow?"), ...STORIES.mom])).toBe("One less thing to remember.");
  });

  it("is the latest of two just as good", () => {
    expect(best(STORIES.two)).toBe("New York, $94 cheaper.");
  });

  it("is never one it had no answer to, if there’s anything else", () => {
    const story = storyOf(base, [t("lol"), t("asdf qwer zxcv")]);
    expect(bestOf(story.exchanges, story.turns)).toBe(story.exchanges[0]);
    expect(story.exchanges.map((e) => presentable(e, story.turns))).toEqual([true, false]);
  });

  it("is a booked dinner before there is anything to show", () => {
    const story = sampleStory(base);
    expect(lineFor(story.exchanges, story.turns)).toBe("2 texts. Dinner for four, booked.");
  });
});

describe("watching someone else’s conversation", () => {
  it("ends with everything that was said, and never starts with the end", () => {
    for (const [id, inputs] of Object.entries(STORIES)) {
      const story = storyOf(base, inputs);
      const frames = replayOf(story);
      const final = frames.at(-1)!;
      expect(gist(final.messages.slice(1)), id).toEqual(gist(story.messages.map((m) => m.message)));
      expect(final.typing).toBe(false);
      expect(frames[0].messages.length, id).toBeLessThan(final.messages.length);
      expect(final.at, id).toBeLessThan(11);
    }
  });

  it("only ever adds to the thread", () => {
    const frames = replayOf(storyOf(base, STORIES.receipt));
    frames.slice(1).forEach((frame, i) => {
      expect(frame.at).toBeGreaterThanOrEqual(frames[i].at);
      expect(frame.messages.slice(0, frames[i].messages.length).map((m) => m.id)).toEqual(frames[i].messages.map((m) => m.id));
    });
  });

  it("offers nothing that opens the reader’s own things", () => {
    const frames = replayOf(storyOf(base, [t("Remember I'm allergic to shellfish"), preset("dinner")]));
    for (const m of frames.at(-1)!.messages) expect(m.kind === "marker" ? m.itemId : undefined).toBeUndefined();
  });
});
