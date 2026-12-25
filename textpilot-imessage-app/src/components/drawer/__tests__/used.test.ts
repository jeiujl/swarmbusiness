import { describe, expect, it } from "vitest";
import { chat, play } from "@/lib/sim/__tests__/helpers";
import { step } from "@/lib/sim/simulate";
import type { World } from "@/lib/sim/types";
import { memory } from "@/lib/sim/world";
import { lastUsedFor, used } from "../used";

/** Keys of what the replies to the visitor's last text leaned on. */
const leaned = (w: World) => [...new Set(w.messages.filter((m) => m.turn === w.turn).flatMap((m) => used(w, m).map((x) => x.key)))].sort();

describe("what a reply leaned on", () => {
  it.each([
    ["dinner for four, with Jake maybe coming", chat([play("dinner")]), ["home", "jake-shellfish"]],
    ["a cuisine Jake can’t have", chat(["Book a seafood place for 4 tomorrow at 7"]), ["jake-shellfish"]],
    ["dinner for two, once it knows", chat(["I’m vegetarian", "Book dinner for 2 tomorrow at 7"]), ["diet", "home"]],
    ["the same limit as last time", chat([play("dinner"), "Somewhere cheaper", "Book it", "Book dinner for 2 tomorrow at 7"]), ["dinner-budget", "home"]],
    ["the seat", chat([play("flight"), "Grab it"]), ["seat-window"]],
    ["being asked where it got something", chat(["How do you know that about Jake?"]), ["jake-shellfish"]],
    ["nothing in particular", chat([play("briefing")]), []],
  ])("%s", (_, w, keys) => {
    expect(leaned(w)).toEqual(keys);
  });

  it("the way a bill was split", () => {
    const w = chat([]);
    const knows = { ...w, memories: [...w.memories, { id: "m", key: "split-style", topic: "money" as const, text: "Splits with Jake go evenly", learnedAt: w.now, rev: 0 }] };
    expect(leaned(step(knows, { t: "text", text: "Split this receipt & text Jake", scenario: "receipt" }))).toEqual(["split-style"]);
  });

  it("where parcels go", () => {
    expect(leaned(chat([play("package"), "Side gate is good", "Text me when it lands", "Where’s my package?"]))).toEqual(["side-gate"]);
  });

  it("isn’t something learned from the very same text", () => {
    const w = chat([play("dinner"), "Somewhere cheaper"]);
    expect(memory(w, "dinner-budget")).toBeDefined();
    expect(leaned(w)).not.toContain("dinner-budget");
  });

  it("isn’t a remembered limit when the visitor gave another one", () => {
    const w = chat([play("dinner"), "Somewhere cheaper", "Book it", "Book dinner for 2 tomorrow at 7 under $60"]);
    expect(leaned(w)).not.toContain("dinner-budget");
  });
});

describe("what it was last used for", () => {
  it("is the visitor’s own text", () => {
    const w = chat([play("dinner"), "Book it", play("flight")]);
    expect(lastUsedFor(w, memory(w, "jake-shellfish")!)).toBe("Book dinner for 4 Friday");
    expect(lastUsedFor(w, memory(w, "seat-window")!)).toBeUndefined();
  });

  it("starts again when the fact changes", () => {
    const w = chat([play("dinner"), "Book it", "I live in Oakland"]);
    expect(lastUsedFor(w, memory(w, "home")!)).toBeUndefined();
  });
});
