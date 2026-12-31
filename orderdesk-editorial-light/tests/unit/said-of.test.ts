import { describe, expect, it } from "vitest";
import { layOut } from "@/components/workbench/marks";
import { runEngine } from "@/lib/engine";

/** Words away from a line that speak of it: they are kept with it, and light up in the document when it does. */

const LIST = "4 QO120\n2 QO230\n6 HOM250\n3 BR120";
const read = (text: string) => runEngine({ text, receivedAt: "2027-01-12T10:30:00" });
const saidIn = (text: string) => read(text).lines.map(({ said = [] }) => said.map(({ start, end }) => text.slice(start, end)));
const noted = (text: string) => read(text).lines.flatMap(({ issues }) => issues.map(({ message }) => message));

describe("what a line knows of the rest of the message", () => {
  it.each<[said: string, of: string[][]]>([
    ["line 2 should be 10", [[], ["line 2 should be 10"], [], []]],
    ["actually make the QO120 10", [["actually make the QO120 10"], [], [], []]],
    ["line 2 at 38.50 and line 1 at 12.00", [["line 1 at 12.00"], ["line 2 at 38.50"], [], []]],
    ["no subs on line 3", [[], [], ["no subs on line 3"], []]],
    ["no subs on the HOM250", [[], [], ["no subs on the HOM250"], []]],
    ["no subs please", [["no subs"], ["no subs"], ["no subs"], ["no subs"]]],
    ["we only need half of line 3", [[], [], ["we only need half of line 3"], []]],
    ["thanks, see you Friday", [[], [], [], []]],
  ])("%s", (said, of) => expect(saidIn(`${LIST}\n\n${said}`)).toEqual(of));

  it("leaves out what takes the line off, which it holds by itself", () => {
    expect(saidIn(`${LIST}\n\ncancel line 2`)).toEqual([[], [], [], []]);
  });

  it("says which way to look", () => {
    expect(noted("4 QO120\n\nmake the QO120 10")).toEqual(["Changed from 4 to 10 further down."]);
    expect(noted("4 QO120\n2 QO230\n\nline 2 should be 10")).toEqual(["Changed from 2 to 10 further down."]);
    expect(noted("line 2 should be 10\n\n> 4 QO120\n> 2 QO230")).toEqual(["Changed from 2 to 10 further up."]);
  });
});

describe("those words in the document", () => {
  const runs = (text: string) =>
    layOut(text, read(text))
      .flatMap((block) => block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.runs)))
      .filter(({ lineId }) => lineId)
      .map(({ lineId, others, first, beside, pieces }) => [pieces.map((piece) => piece.text).join(""), [lineId, ...others].join(" "), first ? "first" : beside ? "beside" : "more"]);

  it("belong to their line, and are not where it starts", () => {
    expect(runs("line 2 should be 10\n\n> 4 QO120\n> 2 QO230")).toEqual([
      ["line 2 should be 10", "L2", "beside"],
      ["4 QO120", "L1", "first"],
      ["2 QO230", "L2", "first"],
    ]);
  });

  it("belong to every line when they speak of all", () => {
    expect(runs("4 QO120\n2 QO230\nno subs please")).toContainEqual(["no subs", "L1 L2", "beside"]);
  });
});
