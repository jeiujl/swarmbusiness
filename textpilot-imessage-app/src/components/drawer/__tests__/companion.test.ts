import { describe, expect, it } from "vitest";
import { chat, play } from "@/lib/sim/__tests__/helpers";
import { step } from "@/lib/sim/simulate";
import type { World } from "@/lib/sim/types";
import { compare, pile, type Landing } from "../companion";

const say = (w: World, text: string) => step(w, { t: "text", text });
const brief = (found: Landing[]) => found.map((l) => `${l.kind} ${l.key.replace(/-\d+$/, "")}`);
const landing = (id: string, kind: Landing["kind"], parts: Landing["parts"] = ["title"]): Landing => ({ id, key: id, section: "memory", title: id, kind, parts });

describe("what a reply did", () => {
  it("is nothing when it only talked", () => {
    const w = chat([]);
    expect(compare(w, say(w, "What’s tomorrow look like?"))).toEqual([]);
  });

  it("is every new row, in page order", () => {
    const w = chat([play("dinner")]);
    expect(brief(compare(w, say(w, "Book it")))).toEqual(["new dinner-spot", "new leave-table", "new table"]);
  });

  it("says which part of a row changed", () => {
    const w = chat([]);
    expect(compare(w, say(w, "Move the dentist to thursday at 10"))).toMatchObject([{ key: "dentist", kind: "changed", parts: ["when"] }]);
  });

  it("counts a cancelled event as gone", () => {
    const w = chat([]);
    expect(brief(compare(w, say(w, "Cancel my run with Sam")))).toEqual(["gone run"]);
  });
});

describe("what’s waiting to be seen", () => {
  it("lists something that changed twice once, with everything that changed", () => {
    const all = pile([landing("a", "new", ["title", "when"]), landing("b", "new")], [landing("a", "changed", ["detail"])]);
    expect(all.map((l) => l.id)).toEqual(["b", "a"]);
    expect(all[1]).toMatchObject({ kind: "new", parts: ["title", "when", "detail"] });
  });

  it("drops what came and went before anyone looked", () => {
    expect(pile([landing("a", "new")], [landing("a", "gone")])).toEqual([]);
    expect(pile([landing("a", "changed")], [landing("a", "gone")])).toMatchObject([{ id: "a", kind: "gone" }]);
  });
});
