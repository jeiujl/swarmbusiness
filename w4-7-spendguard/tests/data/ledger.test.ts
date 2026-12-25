import { describe, expect, it } from "vitest";
import { AGENTS } from "@/lib/data/agents";
import { INCOMING } from "@/lib/data/incoming";
import { LEDGER } from "@/lib/data/ledger";
import { REVIEWERS } from "@/lib/data/people";
import { fromLocal, localParts } from "@/lib/time";
import type { PurchaseEntry } from "@/lib/data/entry";
import { BANNED_IN_TEXT, entryOf, evaluationOf, SEED } from "./support";

const ALL: readonly PurchaseEntry[] = [...LEDGER, ...INCOMING];
const isSubscription = (entry: PurchaseEntry) => entry.cycle === "monthly" || entry.cycle === "annual";

describe("the ledger", () => {
  it("covers July 1 to December 17, 10:31 AM, with at least 170 purchases in order", () => {
    expect(LEDGER.length).toBeGreaterThanOrEqual(170);
    expect(LEDGER[0].at.slice(0, 10)).toBe("2026-07-01");
    expect(LEDGER[LEDGER.length - 1].at).toBe("2026-12-17 10:31");
    const times = LEDGER.map(({ at }) => at);
    expect(times).toEqual(times.toSorted());
    expect(new Set(times).size).toBe(times.length);
  });

  it("names every purchase once, across the history and the script", () => {
    expect(new Set(ALL.map(({ key }) => key)).size).toBe(ALL.length);
  });

  it("only refers to agents, vendors and earlier purchases that exist", () => {
    for (const [index, entry] of ALL.entries()) {
      expect(SEED.agents[entry.agent], entry.key).toBeDefined();
      expect(SEED.vendors[entry.vendor], entry.key).toBeDefined();
      const earlier = new Map(ALL.slice(0, index).map((other) => [other.key, other]));
      for (const key of [...(entry.cites ?? []), ...(entry.renews ? [entry.renews] : [])]) {
        expect(earlier.has(key), `${entry.key} refers to ${key}`).toBe(true);
      }
      const renewed = entry.renews && earlier.get(entry.renews);
      if (!renewed) continue;
      expect([entry.vendor, entry.itemKey, entry.agent]).toEqual([renewed.vendor, renewed.itemKey, renewed.agent]);
    }
  });

  it("was written on working days in working hours, apart from the purchases that are about the hour", () => {
    const unusual = LEDGER.filter(({ at }) => {
      const { weekday, hour } = localParts(fromLocal(at));
      return weekday === 0 || weekday === 6 || hour < 8 || hour >= 18;
    });
    expect(unusual.map(({ key }) => key)).toEqual([
      "ads-weekend", "twilio-2026-11-18", "gate-batteries", "ads-black-friday", "stranded-driver-car",
    ]);
  });

  it("gives every purchase its own reason, except that a renewal may repeat the one before it", () => {
    const firstWith = new Map<string, PurchaseEntry>();
    for (const entry of ALL) {
      const first = firstWith.get(entry.justification);
      if (!first) {
        firstWith.set(entry.justification, entry);
        continue;
      }
      const isRenewal = isSubscription(entry) && entry.renews !== undefined && first.itemKey === entry.itemKey;
      expect(isRenewal, `${first.key} and ${entry.key}`).toBe(true);
    }
  });

  it("is written in whole, plain sentences", () => {
    const notes = LEDGER.flatMap(({ verdicts = [] }) => verdicts.map(({ note }) => note));
    for (const text of [...ALL.map(({ justification }) => justification), ...notes]) {
      expect(text).toMatch(/^[A-Z0-9$].*[.?]$/);
      expect(text).not.toMatch(BANNED_IN_TEXT);
      expect(text.length, text).toBeLessThanOrEqual(110);
    }
    for (const { item, key } of ALL) {
      expect(item, key).toMatch(/^[A-Z0-9].*[^.]$/);
      expect(item, key).not.toMatch(BANNED_IN_TEXT);
      expect(item.length, item).toBeLessThanOrEqual(60);
    }
  });

  it("avoids round amounts, which real invoices rarely have", () => {
    const oneOff = LEDGER.filter(({ cycle, category }) =>
      cycle === "one-time" || (cycle === "usage" && category !== "telecom"));
    const round = oneOff.filter(({ amountCents }) => amountCents % 100_00 === 0);
    expect(round.length / oneOff.length).toBeLessThan(0.12);
  });
});

describe("prices", () => {
  /** Quantity and unit price, plus delivery where the reason mentions it. */
  const SUMS: Record<string, [quantity: number, unitCents: number, extraCents?: number]> = {
    "slack-2026-07-06": [118, 8_75], "slack-2026-10-06": [121, 8_75], "ringcentral-2026-07-06": [26, 35_00],
    "github-2026-07-17": [10, 4_00], "notion-2026-07-21": [35, 24_00], "microsoft-2026-07-22": [165, 22_00],
    "zendesk-2026-07-20": [22, 69_00], "samsara-2026-07-20": [96, 33_00], "dat-2026-07-28": [3, 319_00],
    "recruiter-lite-2026-07-13": [2, 170_00], "hubspot-2026-07-13": [3, 50_00, 890_00],
    "checkr-2026-07-02": [17, 69_49], "checkr-2026-08-04": [21, 69_49], "checkr-2026-09-02": [18, 69_49],
    "checkr-2026-10-02": [34, 69_49], "checkr-2026-11-03": [22, 69_49], "checkr-2026-12-02": [19, 69_49],
    "descartes-2026-07-16": [457, 2_50], "descartes-2026-08-18": [483, 2_50], "descartes-2026-09-17": [470, 2_50],
    "descartes-2026-10-16": [501, 2_50], "descartes-2026-11-17": [488, 2_50], "descartes-december": [507, 2_50],
    "udemy-plan": [7, 360_00], "dispatch-monitors": [6, 159_99],
    "laptops-july": [6, 1_529_00], "laptops-october": [8, 1_529_00],
    "trailer-tires-july": [8, 418_65], "drive-tires-august": [8, 582_40], "steer-tires": [6, 873_10],
    "closet-batteries": [8, 357_66], "stretch-wrap-july": [3, 63_83], "stretch-wrap-september": [3, 66_21],
    "stretch-wrap-december": [3, 66_21], "pallets-july": [60, 14_50], "conference-booth": [1, 10_450_00],
    "developer-licenses": [6, 979_00], "jetbrains-january": [1, 979_00], "first-aid-september": [8, 107_00],
    "tablets-carlisle": [7, 649_99, 7 * 52_10], "tablets-savannah": [5, 869_00, 5 * 109_99],
    "tablets-buffalo": [5, 869_00, 5 * 112_99],
    "gift-boxes": [150, 34_90], "desk-calendars": [315, 5_49, 135_00], "holiday-lunch": [215, 17_90],
    "driver-class-rooms": [20, 144_00], "workshop-rooms": [18, 149_00], "safety-day-lunch": [34, 18_00],
    "savings-plan": [365 * 24, 1_48], "llm-credits": [12, 400_00], "contact-list-august": [2_900, 50],
    "contact-list-september": [3_500, 50], "contact-list-december": [3_900, 50], "tire-chains": [6, 184_60],
    "tire-chains-again": [4, 184_60], "zendesk-december": [31, 69_00], "github-december": [10, 4_00],
    "notlon-workspace": [10, 24_00], "support-headsets": [10, 89_95], "laptops-january": [6, 1_529_00 + 189_99],
    "break-room-tables": [4, 289_99], "power-adapters": [6, 38_99], "reserved-databases": [2, 15_740_00],
    "dispatcher-gift-cards": [10, 50_00], "ice-melt": [20, 19_73], "w2-forms": [6, 59_99], "conference-flights": [5, 512_60],
  };

  it("match the quantities and unit prices they are made of", () => {
    const amounts = new Map(ALL.map((entry) => [entry.key, entry.amountCents]));
    for (const [key, [quantity, unitCents, extraCents = 0]] of Object.entries(SUMS)) {
      expect(amounts.get(key), key).toBe(quantity * unitCents + extraCents);
    }
  });

  it("lie within the vendor's usual range when the rules approved the purchase on their own", () => {
    for (const entry of LEDGER.filter(({ key }) => evaluationOf(key).decision === "APPROVE")) {
      const { lowCents, highCents, cycle } = SEED.vendors[entry.vendor].typicalPrice;
      if (cycle !== entry.cycle) continue;
      const { usdCents } = evaluationOf(entry.key);
      expect(usdCents, entry.key).toBeGreaterThanOrEqual(lowCents);
      expect(usdCents, entry.key).toBeLessThanOrEqual(highCents);
    }
  });
});

describe("people's decisions", () => {
  const decided = LEDGER.filter(({ verdicts }) => verdicts);

  it("come after the request, on a working day, between 8 AM and 6 PM", () => {
    for (const { key, at, verdicts = [] } of decided) {
      let previous = at;
      for (const verdict of verdicts) {
        const { weekday, hour } = localParts(fromLocal(verdict.at));
        expect(verdict.at > previous, key).toBe(true);
        expect(weekday >= 1 && weekday <= 5 && hour >= 8 && hour < 18, `${key} at ${verdict.at}`).toBe(true);
        previous = verdict.at;
      }
    }
  });

  it("are made by a reviewer who does not own the agent", () => {
    const ownerOf = Object.fromEntries(AGENTS.map((agent) => [agent.id, agent.owner.id]));
    for (const { key, agent, verdicts = [] } of decided) {
      for (const { by } of verdicts) {
        expect(REVIEWERS.map(({ id }) => id as string), key).toContain(by);
        expect(by, `${key} was decided by the owner of its agent`).not.toBe(ownerOf[agent]);
      }
    }
  });

  it("each have their own note", () => {
    const notes = decided.flatMap(({ verdicts = [] }) => verdicts.map(({ note }) => note));
    expect(new Set(notes).size).toBe(notes.length);
  });

  it("take two people above $10,000 once the policy asks for it", () => {
    const approvers = (key: string) => entryOf(key).verdicts?.map(({ by }) => by);
    expect(approvers("conference-booth")).toEqual(["marisol-vega", "tobias-lindqvist"]);
    expect(approvers("switches-buffalo")).toEqual(["marisol-vega", "tobias-lindqvist"]);
    expect(approvers("laptops-october")).toEqual(["tobias-lindqvist"]);
  });
});
