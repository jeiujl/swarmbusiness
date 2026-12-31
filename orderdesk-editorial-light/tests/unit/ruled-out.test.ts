import { describe, expect, it } from "vitest";
import { checksOf, linesOf } from "./engine-lines";

describe("a fact they rule out", () => {
  it.each([
    ["not the ... kind", "4 20 amp single pole QO, not the AFCI kind", ["4 QO120"]],
    ["not ...", "4 QO 20A single pole breakers, not GFCI", ["4 QO120"]],
    ["no ...", "6 homeline 20 amp single pole, no arc fault", ["6 HOM120"]],
    ["no tamper resistant", "5 20a white duplex receptacles, no tamper resistant", ["5 BR20-W"]],
    ["w/o", "12 duplex recep 20a white, w/o tamper", ["12 BR20-W"]],
    ["without the lights", "2 red exit signs without the lights", ["2 LQM S W 3 R 120/277 EL N M6"]],
    ["a sentence of its own", "Can you send 5 QO 20 amp 1 pole? Nothing with arc fault.", ["5 QO120"]],
    ["what they don't want", "10 QO 20 amp single pole breakers, do not want the GFCI or AFCI", ["10 QO120"]],
    ["the other maker's part number", "4 QO120 not QO230", ["4 QO120"]],
    ["a number they do not need today", "no QO120 today, just 3 QO230", ["3 QO230"]],
    ["in Spanish", "necesito 4 breakers QO de 20 amp un polo, que no sean AFCI", ["4 QO120"]],
    ["sin", "4 QO breakers 20a 1p sin GFCI", ["4 QO120"]],
    ["the other way to join it", "10 1/2 EMT connectors, compression not set screw", ["10 2902RT"]],
    ["goods that go without their name", "10 1 pole 20a QO, do not want the GFCI or AFCI", ["10 QO120"]],
    ["in the middle of a list", "10 breakers QO 20A single pole, no arc faults, and 2 QO230", ["10 QO120", "2 QO230"]],
    ["below the list", "Need the following:\n4 20 amp QO single pole\n6 15 amp QO single pole\n\nNo arc fault breakers please", ["4 QO120", "6 QO115"]],
  ])("speaks for no item: %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
    expect(checksOf(text)).toEqual(lines.map(() => []));
  });

  it("gives way to a part number", () => {
    expect(linesOf("Need 4 QO120, not the GFCI ones, just regular. and 1 QO120GFI")).toEqual(["4 QO120", "1 QO120GFI"]);
    expect(linesOf("2 QO120CAFI, not the plain ones")).toEqual(["2 QO120CAFI"]);
  });

  it("keeps the maker they do not want out", () => {
    expect(linesOf("6 20 amp 1 pole plug-on breakers, anything but Eaton")[0]).not.toMatch(/BR|CH/);
  });

  it.each([
    ["a count they take back", "12 not 10 QO120", ["12 QO120"]],
    ["the number of a wire", "3 rolls No. 12 stranded black", ["3 THHN-12-STR-BLK-500"]],
    ["the number of a part", "part no QO120 qty 4", ["4 QO120"]],
    ["when they need it", "4 QO120, no rush, not needed until Monday", ["4 QO120"]],
    ["when they need all of it", "4 QO120, 2 QO230. We don't need them until Friday", ["4 QO120", "2 QO230"]],
    ["how they feel about it", "4 QO120, not sure about the color", ["4 QO120"]],
    ["what they cannot take", "4 QO120, no subs", ["4 QO120"]],
    ["a day", "4 QO120 no later than Friday", ["4 QO120"]],
    ["what is wrong at the job", "The old AFCI breaker is not working, need 2 QO120", ["2 QO120"]],
  ])("is not %s", (_, text, lines) => {
    expect(linesOf(text)).toEqual(lines);
  });
});
