import { describe, expect, it } from "vitest";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK } from "@/lib/book";
import { runEngine } from "@/lib/engine";
import { read } from "./engine-lines";

/** The first line, and everything listed for it, the match first. */
function listed(text: string) {
  const [line] = read(text).lines;
  const candidates = [...(line.match ? [line.match] : []), ...line.alternatives];
  return { line, sure: line.match?.confidence ?? 0, items: candidates.map(({ skuId }) => skuId), reasons: candidates.map(({ evidence }) => evidence) };
}

describe("what ours is in place of what they ask for", () => {
  it.each([
    ["4 liquid line driers 3/8 flare", "SPO-C-083-S", "They wrote flare, this is sweat"],
    ["2 filter driers 3/8 flare 8 cu in", "SPO-C-083-S", "They wrote flare, this is sweat"],
    ["500 ft 4/0-4/0-2/0 aluminum SER", "SWR-SER-4-0-4-0-4-0-2-0-AL", "They wrote 4/0-4/0-2/0, this is 4/0-4/0-4/0-2/0"],
    ["100 ft 10/3 SO cord", "SWR-SOOW-10-4", "They wrote 10/3, this is 10/4"],
    ["1 100 amp fused disconnect", "SQD-HU363", "They wrote fused, this is non-fused"],
    ["2 compression connectors 2 inch", "RAC-2128", "They wrote compression, this is set screw"],
  ])("is said first, and holds the line: %s", (text, item, reason) => {
    const { sure, items, reasons } = listed(text);
    expect(sure).toBeLessThan(70);
    expect(items[0]).toBe(item);
    expect(reasons[0][0]).toBe(reason);
  });

  it("is said of every cord we carry in another gauge", () => {
    const { items, reasons } = listed("100 ft 10/3 SO cord");
    expect(items.toSorted()).toEqual(["SWR-SOOW-10-4", "SWR-SOOW-12-3", "SWR-SOOW-16-3"]);
    expect(reasons.map(([first]) => first).toSorted()).toEqual(["They wrote 10/3, this is 10/4", "They wrote 10/3, this is 12/3", "They wrote 10/3, this is 16/3"]);
  });

  it.each(["1 40mm flare nut wrench", "3 threaded couplings 3/4 emt set screw"])("is not made up when the item has the word as well: %s", (text) => {
    expect(listed(text).reasons.flat().filter((reason) => /this is (?:flare|set screw)$/.test(reason))).toEqual([]);
  });
});

describe("the spaces of a panel", () => {
  it.each(["5 200 amp main breaker panels 40 space Square D QO", "1 QO 200 amp 40 space load center", "1 square d qo panel 200a main breaker 40sp"])("a bigger one will do, and somebody has to say yes: %s", (text) => {
    const { sure, items, reasons } = listed(text);
    expect(items[0]).toBe("SQD-QO142M200PC");
    expect(sure).toBeGreaterThanOrEqual(70);
    expect(sure).toBeLessThan(90);
    expect(reasons[0]).toContain("They wrote 40 space, this is 42 space");
  });

  it.each(["1 QO 200 amp main breaker panel 60 space", "1 homeline 200 amp panel 40 space"])("a smaller one will not: %s", (text) => {
    const { sure, reasons } = listed(text);
    expect(sure).toBeLessThan(70);
    expect(reasons[0]).toContain(text.includes("60") ? "They wrote 60 space, this is 42 space" : "They wrote 40 space, this is 30 space");
  });

  it.each([
    ["1 homeline 200 amp main breaker panel 30 space", "SQD-HOM3060M200PC"],
    ["1 homeline load center 200a 30SP/60CIR", "SQD-HOM3060M200PC"],
    ["1 QO load center 42 space 52 circuit 200 amp", "SQD-QO142M200PC"],
  ])("the same number is right: %s", (text, item) => {
    const { sure, items } = listed(text);
    expect(items[0]).toBe(item);
    expect(sure).toBeGreaterThanOrEqual(90);
  });

  it("a light is no panel with spaces", () => {
    const { items } = listed("1 40 space panel");
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) expect(DEMO_BOOK.sku(item)?.kind).toBe("load center");
  });
});

describe("no reason and no guess when nothing sensible is alike", () => {
  it.each([
    "1 200 amp transfer switch",
    "1 transfer switch",
    "1 water heater 50 gallon",
    "50 gal gas water heater",
    "2 cans of pipe insulation tape",
    "2 100 ft extension cords",
    "3 ton goodman condenser",
    "2 ea Zinsco type Q 20A double pole",
    "1 heat pump water heater",
    "2 cases of the big filters",
    "1 B1340021 contactor",
  ])("%s", (text) => {
    expect(listed(text).items).toEqual([]);
  });

  it("a panel for breakers is never a water panel", () => {
    const kinds = listed("48 HOM2040M100PC load center").items.map((id) => DEMO_BOOK.sku(id)?.kind);
    expect([...new Set(kinds)]).toEqual(["load center"]);
    expect(listed("2 35 water panels").items[0]).toBe("APR-35");
  });

  it.each(["2 breakers", "6 contactors", "Square D QO breakers 12"])("four of fifty are no guess either, and we ask which: %s", (text) => {
    const { line, items } = listed(text);
    expect(items).toEqual([]);
    expect(line.issues.map(({ message }) => message)).toContain("They do not say which one. Several items fit.");
  });

  it.each([
    ["a 30 amp disconnect", 4],
    ["10 breakers 20 amp single pole", 4],
    ["10 switches", 4],
  ])("a few that fit all they said are listed: %s", (text, count) => {
    expect(listed(text).items).toHaveLength(count);
  });

  it("nothing is listed that hardly anybody would mean", () => {
    for (const { body, from, subject } of RFQS) {
      for (const { alternatives } of runEngine({ text: body, from, subject, receivedAt: "2027-01-12T16:30:00.000Z" }).lines) {
        for (const { confidence } of alternatives) expect(confidence).toBeGreaterThanOrEqual(5);
      }
    }
  });
});

describe("a reason names the goods in the words of the customer", () => {
  it.each([
    ["1 30 amp disconnect 3 pole 600v nema 1", /^Disconnect is what they ask for$/],
    ["2 35/5 caps", /^Capacitor is what they ask for$/],
    ["3 condenser fan motors 1/3 hp 1075", /^Condenser fan motor is what they ask for$/],
    ["2 cogged v-belts BX42", /^Cogged v-belt is what they ask for$/],
  ])("%s", (text, reason) => {
    const said = listed(text).reasons.flat().filter((words) => /is what they ask for$/.test(words));
    expect(said.length).toBeGreaterThan(0);
    for (const words of said) expect(words).toMatch(reason);
  });

  it("another name for it is told as what it is", () => {
    const { reasons } = listed("4 shop lights");
    expect(reasons.flat().join("\n")).not.toMatch(/is what they ask for/);
    expect(reasons[0]).toContain("They wrote “shop lights”, and this is a strip light");
  });

  it("the plain exit sign comes before the one with lamp heads", () => {
    expect(listed("2 green exit signs").items[0]).toBe("LIT-EXRG-EL-M6");
  });

  it("two colors with “or” between them are one wish", () => {
    const reasons = listed("6 EA Exit sign, LED, battery backup, red or green letters").reasons.flat();
    expect(reasons.filter((words) => /They wrote (?:red|green), this is|backup/.test(words))).toEqual([]);
  });
});

describe("a number, and words for another version of it", () => {
  it.each([
    ["3 qo120 gfci", "SQD-QO120GFI", "They wrote qo120, and what they describe is QO120GFI"],
    ["3 hom120 arc fault", "SQD-HOM120CAFI", "They wrote hom120, and what they describe is HOM120CAFI"],
    ["3 cogged a48 belts", "GAT-AX48", "They wrote a48, and what they describe is AX48"],
  ])("say both, and nothing against ours that ours is: %s", (text, item, reason) => {
    const { line, items, reasons } = listed(text);
    expect(items[0]).toBe(item);
    expect(reasons[0][0]).toBe(reason);
    expect(reasons[0].filter((words) => words.includes("does not say"))).toEqual([]);
    expect(line.issues.map(({ message }) => message)).toContain(`${reason}. Please check it.`);
  });

  it("never hold a figure against ours that is the same", () => {
    const reasons = listed("need 10 qo120 but 30 amp").reasons.flat();
    expect(reasons.filter((words) => /^They wrote (.+), this is \1$/.test(words))).toEqual([]);
  });
});

describe("what else stands in the line", () => {
  it.each([
    ["2 green exit signs, my sign supply house has them", "LIT-EXRG-EL-M6", 2],
    ["1 visionpro 8000", "HON-TH8321WF1001", 1],
    ["40 coples EMT de 1/2 de tornillo", "RAC-2022", 40],
  ])("does not hide the item: %s", (text, item, qty) => {
    const { line, items, sure } = listed(text);
    expect([items[0], line.qty]).toEqual([item, qty]);
    expect(sure).toBeGreaterThanOrEqual(90);
  });

  it("the tons of a unit are not the inches of its pad", () => {
    const { sure, reasons } = listed("a new 3 ton condenser pad");
    expect(sure).toBeLessThan(90);
    expect(reasons[0][0]).toBe("They wrote 3 ton, and ours does not say");
  });

  it("“no worries if not” takes nothing off", () => {
    const { lines, remarks } = read("2 QO120, no worries if not");
    expect(lines.filter(({ leftOff }) => leftOff)).toEqual([]);
    expect(remarks.map(({ topic }) => topic)).toEqual(["change"]);
  });

  it.each([
    ["12 space panel with lights", "a light"],
    ["2 milwaukee m18 batteries", "an emergency light"],
    ["1 smoke alarm battery backup", "the alarm for gas"],
    ["3 fuses, 60 amp 600v time delay RK5", "fuses of another size"],
    ["2 40/5 440 caps", "a capacitor of 5"],
  ])("brings up nothing that is another thing: %s, not %s", (text, _) => {
    const { line, items } = listed(text);
    const rest = line.match ? items.slice(1) : items;
    expect(rest.filter((item) => item !== "PKD-TOCFD405")).toEqual([]);
  });
});

describe("letters that stand on their own in our number", () => {
  it.each([
    ["2 EXRG exit signs", "LIT-EXRG-EL-M6"],
    ["2 LQM exit signs", "LIT-LQM-S-W-3-R-120-277-EL-N-M6"],
    ["2 ECRG exit combos", "LIT-ECRG-RD-M6"],
    ["4 CSVT vapor tights", "LIT-CSVT-L48-ALO3-MVOLT-SWW3-80CRI"],
    ["10 3/4 CUMA male adapters", "MUE-CUMA-34"],
    ["2 cphb high bays", "LIT-CPHB-18LM-MVOLT-40K"],
  ])("name it: %s", (text, item) => {
    const { items, reasons, sure } = listed(text);
    expect(items[0]).toBe(item);
    expect(sure).toBeGreaterThanOrEqual(90);
    expect(reasons[0].join("\n")).not.toContain("does not say");
  });

  it("are held against the one that has other letters", () => {
    const { items, reasons } = listed("2 WPX wall packs");
    expect(items.length).toBeGreaterThan(0);
    expect(reasons[0]).toContain("They wrote “wpx”, and ours does not say so");
  });

  it.each(["3 QO120, please send the SDS with it", "4 HOM230 etc", "2 QO120 and the ETC project number is 5512"])("are no goods in talk: %s", (text) => {
    expect(read(text).lines).toHaveLength(1);
  });
});

describe("a name of several words with a slip in it", () => {
  it.each([
    ["10 4 inch mud rigns", "RAC-768", "Read “mud rigns” as mud rings"],
    ["2 pilow blok 1 inch bore", "FYH-UCP205-16", "Read “pilow blok” as pillow block"],
    ["40 wire nust red", "IDL-30-076", "Read “wire nust” as wire nuts"],
    ["4 condensor fan moter 1/3 hp", "USM-1861", "Read “moter” as motor"],
    ["1 shieve ak56", "BRO-AK56H", "“ak56 sheave” is what people call it"],
  ])("is read as that name, and the reason says so: %s", (text, item, reason) => {
    const { items, reasons } = listed(text);
    expect(items[0]).toBe(item);
    expect(reasons[0]).toContain(reason);
  });
});

describe("what they bought before", () => {
  const WARREN = { name: "Warren Ott", email: "wott@marrowcreekschools.example" };

  it("makes no match of an item that shares only the word", () => {
    const [line] = read("6 F54T5HO lamps", WARREN).lines;
    expect([line.match, line.qty]).toEqual([null, 6]);
    expect(line.alternatives.map(({ skuId }) => skuId)).toContain("SYL-FO32-841-ECO");
  });

  it("still finds theirs when they give its number", () => {
    expect(read("2 cases of F32T8/841", WARREN).lines[0].match?.skuId).toBe("SYL-FO32-841-ECO");
  });
});

describe("a number that is none of ours", () => {
  it.each([
    ["48 hom2040m100pc load center", "They wrote HOM2040M100PC, and we have no such number"],
    ["6 F54T5HO lamps", "They wrote F54T5HO, and we have no such number"],
  ])("is said to be that: %s", (text, reason) => {
    for (const { evidence } of read(text).lines[0].alternatives) expect(evidence).toContain(reason);
    expect(read(text).lines[0].alternatives).not.toEqual([]);
  });

  it("is not said of a few letters and figures that may be anything", () => {
    const [line] = read("2 4gt tees 3/4").lines;
    expect([line.match, ...line.alternatives].flatMap((one) => one?.evidence ?? []).join(" ")).not.toContain("no such number");
  });
});
