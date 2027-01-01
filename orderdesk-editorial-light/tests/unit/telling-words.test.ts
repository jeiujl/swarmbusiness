import { describe, expect, it } from "vitest";
import { DEMO_BOOK } from "@/lib/book";
import { read } from "./engine-lines";

/** What the first line was read as, how sure we are, and everything it tells the person. */
function firstOf(text: string) {
  const [{ match, issues, alternatives }] = read(text).lines;
  const sku = match ? DEMO_BOOK.sku(match.skuId) : undefined;
  return { item: sku?.id ?? null, mpn: sku?.mpn ?? null, sure: match?.confidence ?? 0, says: issues.map(({ message }) => message).join(" "), closest: alternatives[0] };
}

describe("goods we do not carry, asked for with the words of goods we do", () => {
  it.each(["1 lb solder lead free", "1 lb lead free solder", "2 rolls of solder", "1 lb 95/5 solder", "3 weather strips"])("are none of the goods that share a word with them: %s", (text) => {
    expect(firstOf(text).item).toBeNull();
  });

  it.each([
    ["5 1/2 press tee copper", "press"],
    ["3 repair couplings 3/4 pvc", "repair"],
    ["3 street elbow 3/4 black iron", "street"],
    ["3 left hand condenser fan motors 1/4 hp", "left"],
    ["5 lead free 3/4 ball valve sweat", "lead free"],
  ])("are asked about when only one word sets them apart: %s", (text, word) => {
    const { sure, says } = firstOf(text);
    expect(sure).toBeLessThan(90);
    expect(says).toContain(`“${word}`);
  });

  it("are asked about when our item says nothing of a figure they give", () => {
    const { mpn, sure, says } = firstOf("4 vapor tights 4 ft 75 watt");
    expect(mpn).toContain("CSVT");
    expect(sure).toBeLessThan(90);
    expect(says).toContain("They wrote 75 W, and ours does not say.");
  });
});

describe("what our own descriptions put a no in front of", () => {
  it.each(["6 cans no rinse coil cleaner", "6 no-rinse coil cleaner"])("rules nothing out: %s", (text) => {
    expect(firstOf(text)).toMatchObject({ item: "NUC-4171-75" });
    expect(firstOf(text).sure).toBeGreaterThanOrEqual(90);
  });

  it("still goes for what it is not", () => {
    expect(firstOf("6 coil cleaner, not the no rinse kind").item).toBe("NUC-4291-08");
  });
});

describe("AC and DC", () => {
  it.each([
    ["4 ice cube relays 24vdc", "IDC-RH2B-UAC24V"],
    ["4 24vdc ice cube relays", "IDC-RH2B-UAC24V"],
    ["4 24 volt dc ice cube relays", "IDC-RH2B-UAC24V"],
    ["4 ice cube relays 24 v dc", "IDC-RH2B-UAC24V"],
    ["2 contactors 2 pole 30 amp with 24vdc coil", "PKD-C230A"],
  ])("are not the same coil: %s", (text, id) => {
    const { item, closest } = firstOf(text);
    expect(item).toBeNull();
    expect(closest.skuId).toBe(id);
    expect(closest.evidence[0]).toMatch(/^They wrote 24 V DC( coil)?, this is 24 V AC coil$/);
  });

  it("are asked about when our item does not say which it takes", () => {
    const { mpn, sure, says } = firstOf("1 transformer 40va 120 v dc to 24v");
    expect(mpn).toContain("PF42440");
    expect(sure).toBeLessThan(90);
    expect(says).toContain("They wrote 120 V DC, and ours does not say DC.");
  });

  it.each([
    ["4 ice cube relays 24vac", "IDC-RH2B-UAC24V"],
    ["4 ice cube relays 24v", "IDC-RH2B-UAC24V"],
    ["10 atc fuses 5 amp 32vdc", "BUS-ATC-5"],
    ["1 60 amp 240v ac disconnect non fused", "ETN-DPU222R"],
  ])("leave alone what fits: %s", (text, id) => {
    expect(firstOf(text).item).toBe(id);
    expect(firstOf(text).sure).toBeGreaterThanOrEqual(90);
  });
});

describe("goods that only come with ours, or share a loose name with them", () => {
  it.each(["3 usb chargers", "3 cleanout brush"])("are asked about: %s", (text) => {
    const { sure, says } = firstOf(text);
    expect(sure).toBeLessThan(90);
    expect(says).toContain("which only comes with this");
  });

  it.each(["3 work light bulbs", "50 3/8 x 3 bolts"])("are not what we have: %s", (text) => {
    expect(firstOf(text).item).toBeNull();
  });

  it("leaves the receptacle with a charger in it alone", () => {
    expect(firstOf("2 usb receptacles white")).toMatchObject({ item: "LEV-T5631-2W", says: "" });
  });
});

describe("what they never said of the only one we carry", () => {
  it.each([
    ["5 gate valves", "the size, and ours is 3/4 inch"],
    ["3 motor pulleys", "the size, and ours is 7/8 inch"],
    ["2 equipment pads", "the size, and ours is 36x36x3"],
    ["3 ceiling boxes", "old work, and ours is"],
  ])("is asked: %s", (text, unsaid) => {
    expect(firstOf(text).says).toContain(`They did not say ${unsaid}. Please check it.`);
  });

  it.each(["5 3/4 gate valves", "5 gate valves three quarter", "2 rolls super 33", "50 mc connectors", "1 step bit", "2 36x36 equipment pads", "2 boiler fill valves", "3 round old work boxes"])("is no question when they did, or need not: %s", (text) => {
    expect(firstOf(text).says).not.toContain("They did not say the size");
    expect(firstOf(text).says).not.toContain("old work");
  });
});

describe("goods called by a wider word, or by the name of their neighbour", () => {
  it.each([
    ["3 1/2 emt adapters", "adapters"],
    ["3 3/4 copper connectors", "connectors"],
    ["3 15 amp adapters", "adapters"],
    ["3 1/2 black fittings", "fittings"],
    ["10 ft 1/2 galvanized pipe", "pipe"],
    ["2 lights with photocell", "lights"],
    ["1 ac pump 115v", "pump"],
  ])("are asked about: %s", (text, word) => {
    const { item, sure, says } = firstOf(text);
    if (item === null) return;
    expect(sure).toBeLessThan(90);
    expect(says).toContain(`They wrote “${word}”, and this is a`);
  });

  it.each([
    ["10 3/4 emt pipe", "ALD-EMT-075"],
    ["2 rolls 18/5 wire", "SWR-TSTAT-18-5-250"],
    ["10 1 gang duplex covers white", "LEV-80703-W"],
    ["2 60a 240v fused switch indoor", "SQD-D222N"],
    ["3 3/4 sealtite elbows", "ARL-LT9075"],
    ["2 boxes red wire connectors", "IDL-30-076"],
  ])("are no question where everybody says it that way: %s", (text, id) => {
    expect(firstOf(text).item).toBe(id);
    expect(firstOf(text).sure).toBeGreaterThanOrEqual(90);
  });
});

describe("what goes with an item, asked for by the number of the item", () => {
  it.each([
    ["3 frn-r-30 holders", "holders"],
    ["3 qo120 lugs", "lugs"],
    ["3 a48 chain", "chain"],
    ["2 c230b coil", "coil"],
    ["2 c230b coils", "coils"],
    ["4 hbl2611 boots", "boots"],
    ["3 ucp205-16 inserts", "inserts"],
    ["3 sprockets a48", "sprockets"],
    ["3 chain a48", "chain"],
    ["3 housings ucp205-16", "housings"],
  ])("is not taken for the item itself: %s", (text, word) => {
    const { sure, says } = firstOf(text);
    expect(sure).toBeLessThan(90);
    expect(says).toContain(`They wrote “${word}”`);
  });

  it.each(["3 QO120 for the basement", "3 qo120 brkr", "3 QO120 plz", "3 qo120 breakers new style", "3 qo120 gray", "2 rolls MUE-ACR-38-50 coil", "3 QO120 kitchen", "3 QO120, thx", "3 genuine QO120", "10 brakers QO120", "3 replacement c230b", "Sent from my iPhone QO230 x2", "3 ucp205-16 blocks", "3 blocks ucp205-16", "2 HOM612L100RB centers", "2 760-401 sensors"])("is no question when the word is only talk, or says the same: %s", (text) => {
    expect(firstOf(text).sure).toBeGreaterThanOrEqual(90);
    expect(firstOf(text).says).toBe("");
  });
});

describe("figures that say another thing than they seem to", () => {
  it.each([
    ["3 90 round 440 cap", "PKD-TRCF45"],
    ["3 3/4 press 45", "MUE-CU45-34"],
    ["3 cal blue plus 2qt", "NUC-4182-24"],
    ["3 50 va 480 to 240 transformer", "SQD-9070T50D1"],
    ["10 ft 3/4 l copper tube", "MUE-ACR-34-50"],
    ["10 ft 1/2 m copper tube", "MUE-ACR-12-50"],
    ["2 3/4 hp condenser fan coil", "USM-5462"],
    ["3 1/2 hp blower coil 230v", "USM-5461"],
    ['3 thermocouple snap fit 24"', "ROB-1980-036"],
  ])("are never sure of ours without a question: %s", (text, id) => {
    const { item, sure, says } = firstOf(text);
    if (item === id) expect({ sure: sure < 90, asked: says !== "" }).toEqual({ sure: true, asked: true });
  });

  it.each([
    ["3 45 round 440 cap", "PKD-TRCF45"],
    ["3 3/4 copper 45", "MUE-CU45-34"],
    ["3 cal blue plus 1qt", "NUC-4182-24"],
    ["2 rolls 3/8 soft copper coil", "MUE-ACR-38-50"],
    ['3 thermocouple snap fit 36"', "ROB-1980-036"],
    ["2 transformers 480v primary 120v secondary 100va", "SQD-9070T100D1"],
  ])("are read as before where they fit: %s", (text, id) => {
    expect(firstOf(text).item).toBe(id);
    expect(firstOf(text).sure).toBeGreaterThanOrEqual(90);
  });
});
