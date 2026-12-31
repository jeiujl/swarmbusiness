import { describe, expect, it } from "vitest";
import { withoutMarks, isMarked } from "@/lib/engine/markup";
import { personIn } from "@/lib/intake/mail";
import { readText } from "@/lib/intake/pasted";
import { linesOf } from "./engine-lines";

const NOW = new Date("2027-01-12T10:30");

describe("text with the marks of a web page left in it", () => {
  const page = "<div>Hi,<br>please quote:</div><ul><li>12 QO120</li><li>4&nbsp;QO230</li></ul><p>Thanks &amp; regards</p>";

  it("is read as the page would show it", () => {
    const { text } = readText(page, NOW);
    expect(text).not.toMatch(/<|&nbsp;/);
    expect(linesOf(text)).toEqual(["12 QO120", "4 QO230"]);
  });

  it("is read by the engine as well, with every word left where it stands", () => {
    expect(isMarked(page)).toBe(true);
    expect(withoutMarks(page)).toHaveLength(page.length);
    expect(linesOf(page)).toEqual(["12 QO120", "4 QO230"]);
  });

  it("is told from a part of an ordinary sentence", () => {
    expect(isMarked("need wire < 600V & 4 QO120")).toBe(false);
  });
});

describe("who sent it", () => {
  it("is the address in the brackets, and not one in the name", () => {
    expect(personIn('"mike@dorseymech.example" <someone@elsewhere.example>')?.email).toBe("someone@elsewhere.example");
  });
});
