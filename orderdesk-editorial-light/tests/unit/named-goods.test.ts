import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { DEMO_BOOK } from "@/lib/book";
import { linesOf } from "./engine-lines";

/** What nobody made a line of, and what is shown instead. */
const shownIn = (text: string) => runEngine({ text, receivedAt: "2027-01-12T16:30:00.000Z" }, DEMO_BOOK).remarks.map(({ start, end }) => text.slice(start, end));

describe("goods they name", () => {
  it.each([
    ["a part number behind an article", "Need 4 QO120, 2 HOM250 and a B68", ["4 QO120", "2 HOM250", "1 B68"]],
    ["two facts and no name", "4 QO120. Also a 40 amp two pole.", ["4 QO120", "1 ?"]],
    ["a row that starts with an article", "4 QO120\na 40 amp two pole\na 50 amp two pole", ["4 QO120", "1 QO240", "1 QO250"]],
    ["the same behind an \"and\"", "4 QO120 for the panel and a 40 amp two pole", ["4 QO120", "1 QO240"]],
    ["what burnt up, and a new one", "My contactor is burnt up. It's a 2 pole 30 amp 24v. Can you get me a new one today?", ["1 C230A"]],
    ["another of what died", "The 30 amp two pole QO in the garage keeps tripping. Send another.", ["1 QO230"]],
    ["one of what they describe", "The motor is a 1/3 hp 1075 rpm 208-230v. Need two.", ["2 1861"]],
    ["something we do not carry", "4 QO120\n1 can glue", ["4 QO120", "1 ?"]],
    ["a setting and a count", "Goulds 1/2hp jet pump pressure switch, 30-50. Just 1.", ["1 9013FSG2J21"]],
    ["a roll of who knows what", "4 QO120\njust send a roll", ["4 QO120", "1 ?"]],
    ["goods behind an ordinal", "We are on the 3rd floor of the building, 4 QO120", ["4 QO120"]],
    ["the only thing they name", "Hey Bob, QO120 for the Miller job.", ["1 QO120"]],
    ["a count that follows in words", "Compressor contactor 40a 2 pole, 24v coil. Two please.", ["2 C240A"]],
  ])("become a line: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it("are a line each when only one is ours", () => {
    expect(linesOf("Need belts for the RTU. A48 and B52.")).toEqual(["1 A48", "1 ?"]);
  });

  it.each([
    ["what stays", "The old 200 amp panel stays. Need 4 QO120", ["4 QO120"]],
    ["the system it is for", "We're replacing the 3 ton system on the roof. Need 4 QO120", ["4 QO120"]],
    ["what the house has", "We have a 100 amp sub panel and a 200 amp main panel at the job. 4 QO120", ["4 QO120"]],
    ["why the van is empty", "Truck stock is out, the list:\n4 QO120", ["4 QO120"]],
    ["what broke at the shop", "2 QO120, pallet jack is broken so no liftgate", ["2 QO120"]],
    ["what the wire feeds", "Running a 60 amp two pole feeder to the garage, need 2 QO120", ["2 QO120"]],
  ])("make no line of the job: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it("are shown when nobody can say whether they want them", () => {
    expect(shownIn("4 QO120. The 60 amp 3 pole keeps getting warm.")).toEqual([expect.stringContaining("60 amp 3 pole")]);
    expect(shownIn("4 QO120. No idea about the building.")).toEqual([]);
  });
});

describe("goods that go back or are there already", () => {
  it.each([
    ["behind a colon", "Return: 2 QO120\nOrder: 4 QO230", ["4 QO230"], "2 QO120"],
    ["under a heading", "Returns:\n2 QO120\n\nNew order:\n4 HOM120", ["4 HOM120"], "2 QO120"],
    ["under a heading and an empty row", "Returns:\n\n2 QO120\n\nNew order:\n\n4 HOM120", ["4 HOM120"], "2 QO120"],
    ["what they have", "We have:\n4 QO120\nWe need:\n6 HOM120", ["6 HOM120"], "4 QO120"],
    ["what is on hand", "Need:\n4 QO230\nOn hand:\n2 QO120", ["4 QO230"], "2 QO120"],
    ["in brackets behind them", "4 QO230\n2 QO120 (return)", ["4 QO230"], "2 QO120"],
    ["behind \"to return\"", "To return:\n2 QO120\n\nTo order:\n4 QO230", ["4 QO230"], "2 QO120"],
    ["over a dash", "Returns -\n2 QO120\n\nNew:\n4 QO230", ["4 QO230"], "2 QO120"],
    ["as items going back", "Items going back:\n2 QO120\n\nPlease send:\n4 HOM120", ["4 HOM120"], "2 QO120"],
    ["in a sentence", "We have 4 QO120 in the van but need 6 QO230", ["6 QO230"], "4 QO120"],
  ])("are not ordered, and still shown: %s", (_, text, lines, shown) => {
    expect(linesOf(text)).toEqual(lines);
    expect(shownIn(text).join(" ")).toContain(shown);
  });

  it.each([
    ["a place", "Kitchen: 4 QO120", ["4 QO120"]],
    ["what they need", "Need: 4 QO120\nHave: 2 QO120", ["4 QO120"]],
    ["a stock order", "Stock order: 4 QO120", ["4 QO120"]],
    ["an empty row behind a heading that asks", "Need:\n\n4 QO120\n2 QO230", ["4 QO120", "2 QO230"]],
    ["a letter that opens with something else", "Following up on the damaged ones, here's the list:\n\n4 QO120\n2 QO230", ["4 QO120", "2 QO230"]],
    ["thanks for the last ones", "Got the last shipment, everything arrived. Next order:\n\n4 QO120", ["4 QO120"]],
  ])("does not hold up what they order: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });

  it("says a thing once, on its line or beside it", () => {
    expect(shownIn("Need: 6 QO120\nHave: 4 QO120")).toEqual([]);
  });
});
