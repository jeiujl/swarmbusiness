import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  clockLabel,
  dueTimes,
  elapsed,
  GAPS,
  gap,
  indexOf,
  paused,
  resumed,
  say,
  spoken,
  started,
  TRACKS,
  type TrackId,
  type Words,
} from "@/lib/pitch";
import type { Cast } from "@/lib/pitch-cast";
import { OBJECTIONS, objectionsFor } from "@/lib/pitch-objections";
import { called, dollars, minutes, several, took } from "@/lib/pitch-speech";
import { leftOut, propsOf, stepsFor } from "@/lib/pitch-tracks";
import { BARE, FULL, LIVE, MOMENTS, PRICE, SWAP } from "./pitch-fixtures";

/** The words of both tracks, on a desk that can show everything and on one that can show nothing. */

const IDS = Object.keys(TRACKS) as TrackId[];
const DESKS: [string, Cast][] = [
  ["a full desk", FULL],
  ["a bare desk", BARE],
  ["a desk without a substitute", { ...FULL, swap: null }],
  ["a desk without a price under the floor", { ...FULL, price: null }],
  ["a price nobody named, on another request", { ...FULL, price: { ...PRICE, docId: "RFQ-2041", named: false, asked: 86 } }],
  ["one item of which there is some", { ...FULL, swap: { ...SWAP, network: 2 } }],
  ["an item that would only be late", { ...FULL, swap: { ...SWAP, short: false } }],
];

/** A fact that was not there, a sentence glued together badly, or "one lines". */
const SLIP =
  /undefined|null|NaN|Infinity|\[object|\{quote\}| {2}|\.\.| [.,]|\b(?:1|one) (?:requests|prices|lines|branches|fixes|days|minutes)\b/i;

const text = (words: Words[], filled = {}) => words.map((entry) => spoken(entry, filled)).join(" ");

describe.each(IDS)("the %s track", (track) => {
  const steps = stepsFor(track, FULL);

  it("takes as long as the card promises", () => {
    expect(steps.reduce((total, { seconds }) => total + seconds, 0)).toBe(TRACKS[track].seconds);
    expect(dueTimes(steps).at(-1)).toBe(TRACKS[track].seconds);
  });

  it("can be said out loud in that time", () => {
    for (const step of steps) {
      const words = text(step.say(LIVE)).split(/\s+/).length;
      expect(words / step.seconds, `${step.id}: ${words} words in ${step.seconds} s`).toBeLessThanOrEqual(3);
    }
  });

  it.each(DESKS)("holds together on %s", (_, cast) => {
    const own = stepsFor(track, cast);
    expect(new Set(own.map(({ id }) => id)).size).toBe(own.length);
    // However little there is to show, it opens with the morning and closes with the ask.
    expect([own[0].id, own.at(-1)!.id]).toEqual([steps[0].id, steps.at(-1)!.id]);
    expect(own.map(({ id }) => id)).toContain("worth");
    for (const step of own) {
      for (const live of MOMENTS) {
        const said = text(step.say(live), live.filled);
        expect(said.length, step.id).toBeGreaterThan(20);
        expect([said, step.notice, step.cue, step.missing].filter(Boolean).join(" ")).not.toMatch(SLIP);
      }
    }
  });

  it("only goes to pages this app has", () => {
    const pages = steps.flatMap(({ scene }) => scene?.path ?? []);
    expect(pages.length).toBeGreaterThan(6);
    for (const path of pages) {
      const route = path.split("?")[0].replace(/^\/(rfq|quotes)\/.+$/, "/$1/[id]");
      expect(existsSync(`src/app${route}/page.tsx`), path).toBe(true);
    }
  });

  it("refers to blanks and objections that exist", () => {
    const known = objectionsFor(track).rest.map(({ id }) => id);
    for (const { id, expect: likely = [], asks = [] } of steps) {
      expect(known, id).toEqual(expect.arrayContaining(likely));
      expect(Object.keys(GAPS), id).toEqual(expect.arrayContaining(asks));
    }
  });

  it("asks for every blank it leaves, in the step or on the card", () => {
    const offered = new Set([...steps, ...objectionsFor(track).rest].flatMap(({ asks = [] }) => asks));
    const used = [
      ...steps.flatMap((step) => MOMENTS.flatMap((live) => step.say(live))),
      ...objectionsFor(track).rest.flatMap(({ answer }) => MOMENTS.flatMap((live) => answer(live, FULL))),
    ].flatMap((words) => words.flatMap((part) => (typeof part === "object" && "gap" in part ? [part.gap] : [])));
    expect([...offered]).toEqual(expect.arrayContaining([...new Set(used)]));
  });

  it("talks like a person and claims nothing it should not", () => {
    const everything = [
      ...steps.flatMap((step) => [text(step.say(LIVE)), step.title, step.notice, step.cue ?? "", step.missing ?? ""]),
      ...objectionsFor(track).rest.flatMap((o) => [o.they, text(o.answer(LIVE, FULL))]),
    ].join(" ");
    expect(everything).not.toMatch(
      /\bAI\b|artificial|machine learning|smart|magic|seamless|supercharge|revolution|leverag|cutting.edge|stand-in/i,
    );
    expect(everything).not.toMatch(/[!—→·]|\p{Extended_Pictographic}/u);
  });
});

describe("what the presenter has not filled in", () => {
  it("stays a blank that can be seen, and reads as speech once it is filled", () => {
    const [morning] = stepsFor("cold", FULL);
    expect(text(morning.say(LIVE))).toContain("How many did [their company] get yesterday?");
    expect(text(morning.say(LIVE), { company: "Prairie State Supply", who: "Carla" })).toMatch(
      /^Carla, this is one inside sales rep.*How many did Prairie State Supply get yesterday\?$/,
    );
  });

  it("never turns into a customer, a price or a sum we made up", () => {
    const investor = text(stepsFor("investor", FULL).flatMap((step) => step.say(LIVE)));
    for (const blank of ["raising", "use", "until", "customers", "price", "heard"] as const) {
      expect(investor).toContain(`[${GAPS[blank].gap}]`);
    }
  });

  it("does not start a show on an empty list as if there were work on it", () => {
    for (const track of IDS) {
      const opening = text(stepsFor(track, FULL)[0].say({ ...LIVE, todo: 0 }));
      expect(opening).toContain("It's empty because I went through it before we spoke.");
      expect(leftOut(track, FULL, 0)).toHaveLength(1);
      expect(leftOut(track, FULL, 4)).toEqual([]);
    }
  });
});

describe("what a desk cannot show", () => {
  it("is left out of the track, and the presenter is told", () => {
    const ids = (track: TrackId, cast: Cast) => stepsFor(track, cast).map(({ id }) => id);
    expect(ids("cold", BARE)).toEqual(["morning", "numbers", "worth", "next"]);
    expect(leftOut("cold", BARE, 8)).toHaveLength(3);
    expect(ids("investor", BARE)).toEqual(["problem", "moat", "wedge", "worth", "built", "ask"]);
    expect(leftOut("investor", BARE, 8)).toHaveLength(4);
    expect(ids("cold", { ...FULL, swap: null })).not.toContain("short");
  });

  it("names the requests a show works on once each, in the order they come up", () => {
    expect(propsOf(stepsFor("cold", FULL)).map(({ docId }) => docId)).toEqual(["RFQ-2041", "RFQ-2049"]);
    expect(propsOf(stepsFor("investor", FULL)).map(({ docId }) => docId)).toEqual(["RFQ-2043", "RFQ-2041", "RFQ-2049"]);
    expect(propsOf(stepsFor("cold", BARE))).toEqual([]);
  });
});

describe("objections", () => {
  it("have one id each, and an answer short enough to say in half a minute", () => {
    expect(new Set(OBJECTIONS.map(({ id }) => id)).size).toBe(OBJECTIONS.length);
    for (const { id, answer } of OBJECTIONS) {
      for (const live of MOMENTS) {
        const said = text(answer(live, FULL));
        expect(said, id).not.toMatch(SLIP);
        expect(said.split(/\s+/).length, id).toBeLessThanOrEqual(75);
      }
    }
  });

  it("put the likely ones first and drop none", () => {
    const { now, rest } = objectionsFor("cold", ["under", "erp"]);
    expect(now.map(({ id }) => id)).toEqual(["under", "erp"]);
    expect(now.length + rest.length).toBe(objectionsFor("cold").rest.length);
  });

  it("say so when the price does not pay for itself", () => {
    const { answer } = OBJECTIONS.find(({ id }) => id === "cost")!;
    const tooMuch = { ...LIVE, inputs: { ...LIVE.inputs, monthlyPrice: 90_000 } };
    expect(text(answer(tooMuch, FULL))).toContain("does not pay for itself");
  });
});

describe("speech", () => {
  it("marks what came from the desk and what only the presenter can say", () => {
    expect(say`${"Carla"} pays ${gap("price")}.`).toEqual([{ fact: "Carla" }, " pays ", { gap: "price" }, "."]);
  });

  it("says numbers the way people do", () => {
    expect([several(1, "line"), several(3, "line"), several(14, "line"), several(0, "line")]).toEqual([
      "one line",
      "three lines",
      "14 lines",
      "no lines",
    ]);
    expect([dollars(38.5), dollars(40)]).toEqual(["$38.50", "$40"]);
    expect([took(44), took(61), took(95), took(150)]).toEqual([
      "44 seconds",
      "one minute",
      "a minute and a half",
      "two and a half minutes",
    ]);
    expect([minutes(2), minutes(1.5), minutes(2.2)]).toEqual(["two minutes", "a minute and a half", "2.2 minutes"]);
  });

  it("names an item by its number only when that can be said", () => {
    expect(called({ ...PRICE.item, brand: "Square D", mpn: "QO120" })).toBe("Square D QO120");
    expect(called(PRICE.item)).toBe("Southwire building wire");
    expect(called({ ...PRICE.item, kind: "nm cable" })).toBe("Southwire NM cable");
  });
});

describe("the clock", () => {
  it("leaves breaks out", () => {
    const running = started(1_000);
    expect(elapsed(running, 11_500)).toBe(10);
    const stopped = paused(running, 11_000);
    expect(elapsed(stopped, 99_000)).toBe(10);
    expect(paused(stopped, 20_000)).toBe(stopped);
    expect(elapsed(resumed(stopped, 61_000), 66_000)).toBe(15);
  });

  it("reads as minutes and seconds", () => {
    expect([clockLabel(0), clockLabel(65), clockLabel(600)]).toEqual(["0:00", "1:05", "10:00"]);
  });
});

describe("where a show is", () => {
  it("falls back to the first step when the one it was left at is gone", () => {
    const steps = stepsFor("cold", FULL);
    expect(indexOf(steps, "erp")).toBe(steps.findIndex(({ id }) => id === "erp"));
    expect(indexOf(stepsFor("cold", BARE), "erp")).toBe(0);
    expect(indexOf(steps, "")).toBe(0);
  });
});
