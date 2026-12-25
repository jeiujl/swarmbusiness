import { describe, expect, it } from "vitest";
import { accept, suggest } from "@/components/phone/suggest";
import { addDays, baseFor } from "@/lib/sim/clock";
import { step } from "@/lib/sim/simulate";
import { createWorld } from "@/lib/sim/world";

/*
 * The words above the drawn keyboard are the page's own idea of what to say,
 * so whoever keeps taking the first one has to end up with something it can do.
 */

const base = baseFor(new Date(2026, 2, 11, 10));

const finish = (start: string) => {
  let draft = accept("", start);
  for (let words = 1; words < 12 && suggest(draft).length; words++) draft = accept(draft, suggest(draft)[0]);
  return draft.trim();
};

describe("taking every first suggestion", () => {
  it("has somewhere to start", () => expect(suggest("").length).toBeGreaterThan(1));

  it.each(suggest(""))("“%s” leads to a text that’s understood, any day of the week", (start) => {
    const text = finish(start);
    for (let day = 0; day < 7; day++) {
      const before = createWorld(addDays(base, day));
      const after = step(before, { t: "text", text });
      const said = after.messages.slice(before.messages.length).flatMap((m) => (m.kind === "text" && m.from === "pilot" ? [m.text] : []));
      expect(said.join(" "), text).not.toMatch(/got past me|past what this demo knows|rather say so than guess/i);
    }
  });
});
