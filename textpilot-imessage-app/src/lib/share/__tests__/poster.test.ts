import { describe, expect, it } from "vitest";
import type { Input, Message } from "@/lib/sim/types";
import { describeScene } from "../alt";
import { compose, FORMATS, tall, type Format, type Poster } from "../layout";
import { markupPen, writable } from "../markup";
import { openShared } from "../opened";
import { encodeShared } from "../link";
import { bestOf, lineFor } from "../outcome";
import { PALETTE } from "../palette";
import { atMost, balance, ellipsis, tidy, type Type, wrap } from "../pen";
import { fitOf, messagesOf, pickAcross, pickFrom, trim } from "../pick";
import { pictureOf } from "../picture";
import { paint } from "../render";
import { LONGEST, sceneOf, splitLine, type Scene } from "../scene";
import { exchangesIn, storyOf, type Pick, type Story } from "../story";
import { base, preset, STORIES, t } from "./stories";

const pen = markupPen();
const LINK = "textpilot.app/r/otter4729";
const SHAPES = Object.keys(FORMATS) as Format[];

const scenes = (story: Story) => (pick: Pick) => sceneOf(story, pick, { line: lineFor(exchangesIn(story, pick), story.turns), link: LINK });

function made(id: string, format: Format): { scene: Scene; poster: Poster; story: Story; pick: Pick } {
  const story = storyOf(base, STORIES[id]);
  const make = scenes(story);
  const fits = (pick: Pick) => fitOf(compose(pen, make(pick), format));
  const pick = story.exchanges.length > 1 ? pickAcross(story, story.exchanges, fits) : pickFrom(story, bestOf(story.exchanges, story.turns)!, fits);
  const scene = make(pick);
  return { scene, poster: compose(pen, scene, format)!, story, pick };
}

const all = Object.keys(STORIES).flatMap((id) => SHAPES.map((format) => [id, format] as const));

describe("every conversation on every poster", () => {
  it.each(all)("%s, %s", (id, format) => {
    const { scene, poster } = made(id, format);
    const { thread, head, tail, foot, w, h, margin } = poster;
    const end = thread.y + tall(poster.rows) * thread.scale;

    expect(scene.items.length).toBeGreaterThan(0);
    // Inside the picture, with nothing on top of anything else.
    expect(thread.x).toBeGreaterThanOrEqual(margin);
    expect(thread.x + thread.width * thread.scale).toBeLessThanOrEqual(w - margin + 1);
    for (const row of poster.rows) expect(row.w).toBeLessThanOrEqual(thread.width + 0.5);
    if (format === "link") {
      expect(thread.y).toBeGreaterThan(20);
      expect(end).toBeLessThan(h - 20);
    } else {
      if (head) expect(thread.y).toBeGreaterThan(head.y + (head.lines.length - 1) * head.row);
      if (tail) expect(end).toBeLessThan(tail.y - tail.type.size * 0.7);
    }
    for (const block of [head, tail]) {
      if (!block) continue;
      expect(block.y + (block.lines.length - 1) * block.row).toBeLessThan(foot.y);
      for (const line of block.lines) expect(pen.measure(line, block.type)).toBeLessThanOrEqual((format === "link" ? thread.x : w - margin) - block.x);
    }

    // Everything that's written stays clear of the edges too, and of the edge of a card.
    const ink = markupPen();
    paint(ink, PALETTE.light, scene, poster, scene.length);
    for (const word of ink.words) {
      expect(word.x, word.text).toBeGreaterThanOrEqual(margin);
      expect(word.x + ink.measure(word.text, word.type), word.text).toBeLessThanOrEqual(w - margin - (word.type.face === "serif" ? 0 : 8 * thread.scale));
      expect(word.y, word.text).toBeGreaterThan(0);
      expect(word.y + word.type.size, word.text).toBeLessThan(h);
    }
  });

  it("says the same whichever shape it is", () => {
    for (const id of ["dinner", "flight", "receipt"]) {
      const lines = SHAPES.map((format) => {
        const { poster } = made(id, format);
        return [...(poster.head?.lines ?? []), ...(poster.tail?.lines ?? [])].join(" ");
      });
      expect(new Set(lines).size, id).toBe(1);
    }
  });

  it("has room for a whole day of errands", () => {
    const { story, pick } = made("five", "story");
    expect(exchangesIn(story, pick)).toHaveLength(5);
  });
});

describe("what goes on it", () => {
  const own = (id: string) => {
    const { story, pick } = made(id, "story");
    return messagesOf(story, story.exchanges[0]).filter((m) => pick.has(m.id));
  };
  const kinds = (list: Message[]) => list.map((m) => `${m.from} ${m.kind}`);

  it("is what they said and what came of it", () => {
    expect(kinds(own("dinner"))).toEqual(["me text", "pilot card", "me text"]);
    expect(kinds(own("receipt")).filter((k) => k === "pilot card")).toHaveLength(1);
  });

  it("leaves out what it had no answer to", () => {
    const story = storyOf(base, STORIES.unclear);
    const pick = pickAcross(story, story.exchanges, (p) => fitOf(compose(pen, scenes(story)(p), "link")));
    expect(exchangesIn(story, pick)).toEqual([story.exchanges[0]]);
  });

  it("shows a lunch that was called off once, not twice", () => {
    const story = storyOf(base, STORIES.cancelled);
    const pick = pickAcross(story, story.exchanges, (p) => fitOf(compose(pen, scenes(story)(p), "square")));
    const shown = story.messages.filter((m) => pick.has(m.message.id)).map((m) => m.message);
    expect(shown.filter((m) => m.kind === "card").map((m) => m.kind === "card" && "state" in m.card && m.card.state)).toEqual(["cancelled"]);
  });

  it("shows the card its line is about, as it stands now", () => {
    const shown = (inputs: Input[]) => {
      const story = storyOf(base, inputs);
      const best = bestOf(story.exchanges, story.turns)!;
      return SHAPES.map((format) => {
        const pick = pickFrom(story, best, (p) => fitOf(compose(pen, scenes(story)(p), format)));
        const cards = story.messages.flatMap(({ message: m }) => (pick.has(m.id) && m.kind === "card" ? [`${m.card.kind}${"state" in m.card ? ` ${m.card.state}` : ""}`] : []));
        return `${lineFor([best], story.turns)} ${cards.join(", ")}`;
      });
    };
    const everywhere = (line: string) => SHAPES.map(() => line);
    expect(shown([t("Lunch with Ana tomorrow at 1"), t("make it 2")])).toEqual(everywhere("2 texts. Lunch with Ana, moved. event moved"));
    expect(shown([preset("briefing"), t("yes")])).toEqual(everywhere("2 texts. Ready for 3 o’clock. prep"));
    expect(shown([preset("dinner"), t("Something else"), t("Book it")]).every((s) => s.endsWith("reservation booked"))).toBe(true);
  });

  it("keeps a booked dinner on it when a later answer brings it up again, and leaves out the small talk", () => {
    const story = storyOf(base, [...STORIES.dinner, ...STORIES.briefing, ...STORIES.sum]);
    const pick = pickAcross(story, story.exchanges, (p) => fitOf(compose(pen, scenes(story)(p), "story")));
    const cards = story.messages.flatMap(({ message }) => (pick.has(message.id) && message.kind === "card" ? [message.card.kind] : []));
    expect(cards).toEqual(["reservation", "briefing"]);
    expect(exchangesIn(story, pick)).toHaveLength(2);
  });

  it("keeps the replies when there’s nothing but talk", () => {
    const { story, pick } = made("chat", "story");
    expect(pick.size).toBe(story.messages.length);
  });

  it("drops what matters least when a smaller shape has no room", () => {
    const story = storyOf(base, STORIES.receipt);
    const everything = new Set(story.messages.map((m) => m.message.id));
    const make = scenes(story);
    const kept = trim(story, everything, (pick) => fitOf(compose(pen, make(pick), "link")));
    expect(kept.size).toBeGreaterThan(0);
    expect(kept.size).toBeLessThan(everything.size);
    expect(compose(pen, make(kept), "link")).not.toBeNull();
    expect(story.messages.filter((m) => kept.has(m.message.id)).some((m) => m.message.from === "me")).toBe(true);
  });

  it("is read out in full to anyone who can’t see it", () => {
    const words = describeScene(made("dinner", "story").scene);
    for (const part of ["2 texts. Dinner for four, booked.", "You: Book dinner for 4 Friday.", "Osteria Lena", "Booked", "You: Book it."]) expect(words).toContain(part);
    expect(words).not.toContain("Sample");
  });
});

describe("the clip", () => {
  it("is never longer than people watch, and holds on the finished poster", () => {
    for (const id of Object.keys(STORIES)) {
      const { scene } = made(id, "story");
      expect(scene.length, id).toBeLessThanOrEqual(LONGEST + 0.01);
      expect(scene.length - scene.rest, id).toBeGreaterThan(2);
      for (const item of scene.items) expect(item.at, id).toBeLessThan(scene.rest);
    }
  });

  it("opens on something to look at, never on dots, and gives people time to read it", () => {
    for (const id of Object.keys(STORIES)) {
      const { scene, story } = made(id, "story");
      const alone = story.messages.filter((m) => m.message.kind === "card").map((m) => new Set([m.message.id]));
      for (const each of [scene, ...alone.map(scenes(story))]) {
        expect(each.items[0].at, id).toBeLessThan(0);
        expect(each.items[0].dots, id).toBeUndefined();
        expect(each.length, id).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it("starts with their first text, and ends as the conversation did", () => {
    const { scene, story } = made("dinner", "story");
    expect(scene.items[0].body).toEqual({ kind: "text", text: "Book dinner for 4 Friday" });
    const card = scene.items.find((i) => i.body.kind === "card")!.body;
    const states = card.kind === "card" ? card.states.map((s) => ("state" in s.card ? s.card.state : "")) : [];
    expect(states).toEqual(["held", "booked"]);
    expect(card.kind === "card" && card.states.at(-1)!.card).toEqual(story.messages.map((m) => m.message).find((m) => m.kind === "card")!.card);
  });

  it("counts the texts as they’re sent", () => {
    expect(made("dinner", "story").scene.head.map((h) => h.text)).toEqual(["1 text.", "2 texts."]);
  });
});

describe("setting type", () => {
  const type: Type = { face: "serif", size: 100 };

  it("never cuts a word in two while the word fits", () => {
    for (const text of ["Delivered at 2:26.", "Lunch with Ana, off the calendar.", "One less thing to remember.", "Dinner, a flight and the bill, handled."]) {
      const words = text.split(" ");
      const widest = Math.max(...words.map((word) => pen.measure(word, type)));
      for (let width = widest + 1; width < widest * 4; width += 37) {
        for (const lines of [wrap(pen, text, type, width), balance(pen, text, type, width), tidy(pen, text, type, width)]) {
          expect(lines.join(" ")).toBe(text);
          for (const line of lines) expect(pen.measure(line, type)).toBeLessThanOrEqual(width);
        }
      }
    }
  });

  it("breaks a word only when it’s wider than the line", () => {
    const lines = wrap(pen, "https://example.com/a/very/long/address/indeed", type, 300);
    expect(lines.length).toBeGreaterThan(3);
    expect(lines.join("")).toBe("https://example.com/a/very/long/address/indeed");
  });

  it("may break after a hyphen, as Messages does", () => {
    const lines = wrap(pen, "Tell Bartholomew-Alexander I’m late", type, pen.measure("Tell Bartholomew-", type) + 1);
    expect(lines).toEqual(["Tell Bartholomew-", "Alexander I’m late"]);
    expect(wrap(pen, "a  b - c", type, 9999)).toEqual(["a b - c"]);
  });

  it("shows when something was left off", () => {
    const lines = wrap(pen, "one two three four five six seven eight nine ten", type, 420);
    const short = atMost(pen, lines, 2, type, 420);
    expect(short).toHaveLength(2);
    expect(short[1]).toMatch(/…$/);
    expect(pen.measure(short[1], type)).toBeLessThanOrEqual(420);
    expect(atMost(pen, lines, 99, type, 420)).toBe(lines);
  });

  it("ends a shortened line on something that can end it", () => {
    const short = (text: string, room: string) => ellipsis(pen, text, type, pen.measure(`${room}…`, type) + 1);
    expect(short("Dinner for the whole family", "Dinner for the")).toBe("Dinner…");
    expect(short("Coffee, and a walk", "Coffee, and")).toBe("Coffee…");
    expect(short("Table at 7:30 tonight", "Table at 7:30")).toBe("Table at 7:30…");
    expect(short("Little Comal, $81.68 with tip", "Little Comal, $81.68")).toBe("Little Comal, $81.68…");
    expect(atMost(pen, ["Dinner for the", "whole family"], 1, type, 9999)).toEqual(["Dinner…"]);
  });

  it("takes no longer over text made to be slow", () => {
    for (const unit of ["-", " ", ".", " -,", " and", " of,", "i"]) {
      // Twenty shows a pattern that doubles its work with each letter. Five hundred is the most anyone can send.
      for (const times of [20, 500]) {
        const text = `${unit.repeat(times).slice(0, 498)}x`;
        const start = performance.now();
        for (const width of [60, 400, 1200]) {
          ellipsis(pen, text, type, width);
          tidy(pen, text, type, width);
          balance(pen, text, type, width);
        }
        expect(performance.now() - start).toBeLessThan(400);
      }
    }
  });

  it("splits the line after its first sentence", () => {
    expect(splitLine("2 texts. Dinner for four, booked.")).toEqual(["2 texts.", "Dinner for four, booked."]);
    expect(splitLine("  Best   birthday  ever ")).toEqual(["Best birthday ever", ""]);
    expect(splitLine("Saved $9.50 on lunch. Again!")).toEqual(["Saved $9.50 on lunch.", "Again!"]);
  });
});

describe("the picture that goes with a link", () => {
  const opened = async (texts: string[]) => {
    const link = await encodeShared({ base, theme: "light", code: "otter4729", inputs: texts.map((text) => t(text)) });
    return (await openShared(link.ok ? link.data : ""))!;
  };

  it("is only ever asked for letters the server has", async () => {
    const shared = await opened(["Tell Zoë I’m running late 🎉", "remind me to buy ñoquis 🍝 at 6"]);
    const picture = pictureOf(shared, "textpilot.app");
    const written = picture.words.map((w) => w.text).join(" ");
    expect(written).not.toMatch(/[^\n -~\u00a0-\u00ff‘’“”•…–—€]/);
    expect(picture.svg).not.toMatch(/<image|NaN|undefined|Infinity/);
  });

  it("gives nothing away when the link is broken, or in letters it can’t write", async () => {
    for (const shared of [null, await opened(["谢谢"])]) {
      const written = pictureOf(shared, "textpilot.app").words.map((w) => w.text);
      expect(written.slice(0, 2)).toEqual(["A conversation", "with TextPilot."]);
      expect(written.join(" ")).not.toMatch(/谢|English/);
    }
  });

  it("knows what it can write", () => {
    expect(writable("Book it 🎉")).toBe("Book it");
    expect(writable("Dvořák at 8")).toBe("Dvorák at 8");
    expect(writable("今晚两个人")).toBeNull();
    expect(writable("")).toBe("");
  });
});
