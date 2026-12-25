import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { statement } from "@/lib/analytics";
import { verifyChain } from "@/lib/audit";
import { arrivalTime, toRequest } from "@/lib/data/arrivals";
import type { IncomingEntry } from "@/lib/data/entry";
import { INCOMING, INCOMING_BY_KEY } from "@/lib/data/incoming";
import { SCENARIO_BY_KEY, SCENARIOS, type ScenarioKey } from "@/lib/data/scenarios";
import { getSeed } from "@/lib/data/seed";
import { addMs, formatStamp, formatTime, fromLocal, localParts, MINUTE } from "@/lib/time";
import type { Decision, RuleId, WorkspaceData } from "@/lib/types";
import { applyCommand, nextRequestId } from "@/lib/workspace/commands";
import { cases } from "../engine/cases";
import { BANNED_IN_TEXT, SEED } from "./support";

interface Played {
  data: WorkspaceData;
  idOf: (key: string) => string;
}

const EVERYONE = SEED.reviewers.map(({ id }) => id);

/** Plays scripted requests in the given order. `verdict` says what people do with each one that needs them. */
function play(entries: readonly IncomingEntry[], verdict?: (key: string) => "approve" | "deny" | null): Played {
  const ids = new Map(getSeed().idByKey);
  let data = SEED;
  for (const entry of entries) {
    const id = nextRequestId(data);
    const request = toRequest(entry, id, arrivalTime(data.clock, entry), "stream", (key) => ids.get(key));
    data = applyCommand(data, { type: "submit", request });
    ids.set(entry.key, id);
    const answer = verdict?.(entry.key);
    if (!answer) continue;
    for (const reviewerId of EVERYONE) {
      if (data.evaluations[id].decision !== "REVIEW" || data.reviews[id]) break;
      const at = addMs(data.clock, MINUTE);
      data = applyCommand(data, { type: answer, requestId: id, reviewerId, note: "Checked.", at });
    }
  }
  return { data, idOf: (key) => ids.get(key) ?? "" };
}

interface Expected {
  decision: Decision;
  confidence: number;
  triggered: RuleId[];
}

/** Every scenario, played in the presenter's order with nothing decided in between. */
const EXPECTED: Record<ScenarioKey, Expected> = {
  "routine-renewal": { decision: "APPROVE", confidence: 99, triggered: [] },
  "routine-purchase": { decision: "APPROVE", confidence: 99, triggered: [] },
  "duplicate-credits": {
    decision: "REVIEW", confidence: 62, triggered: ["approvedVendors", "newVendor", "duplicateWindow"],
  },
  "blocked-vendor": { decision: "DENY", confidence: 99, triggered: ["blockedVendors"] },
  "split-purchase": { decision: "REVIEW", confidence: 84, triggered: ["splitPurchase"] },
  "price-jump": { decision: "REVIEW", confidence: 92, triggered: ["priceDeviation"] },
  "gift-cards": { decision: "DENY", confidence: 99, triggered: ["approvedVendors", "blockedCategories", "agentScope"] },
  "foreign-currency": { decision: "APPROVE", confidence: 98, triggered: [] },
  "lookalike-vendor": { decision: "REVIEW", confidence: 64, triggered: ["approvedVendors"] },
  "out-of-scope": { decision: "REVIEW", confidence: 96, triggered: ["agentScope"] },
  "budget-review": { decision: "REVIEW", confidence: 99, triggered: ["monthlyBudget"] },
  "two-approvers": { decision: "REVIEW", confidence: 95, triggered: ["transactionLimit"] },
  "budget-stop": { decision: "DENY", confidence: 99, triggered: ["monthlyBudget"] },
  "low-confidence": { decision: "REVIEW", confidence: 66, triggered: ["confidenceFloor"] },
  resubmission: { decision: "REVIEW", confidence: 76, triggered: ["duplicateWindow"] },
  "hard-limit": { decision: "DENY", confidence: 99, triggered: ["transactionLimit", "monthlyBudget"] },
  "off-hours": { decision: "REVIEW", confidence: 95, triggered: ["businessHours"] },
  "frozen-agent": { decision: "DENY", confidence: 99, triggered: ["agentScope"] },
};

const scenarioEntry = (key: ScenarioKey) => INCOMING_BY_KEY[SCENARIO_BY_KEY[key].entryKey];

describe("the incoming script", () => {
  const untouched = play(INCOMING);
  const evaluationOf = ({ data, idOf }: Played, key: string) => data.evaluations[idOf(key)];

  it("has at least 26 requests, starting with a renewal, a routine order, the duplicate and the blocked vendor", () => {
    expect(INCOMING.length).toBeGreaterThanOrEqual(26);
    const opening = ["routine-renewal", "routine-purchase", "duplicate-credits", "blocked-vendor"] as const;
    expect(INCOMING.slice(0, 4).map(({ key }) => key)).toEqual(opening.map((key) => SCENARIO_BY_KEY[key].entryKey));
  });

  it("gives every scenario its decision, confidence and rules", () => {
    for (const { key, entryKey } of SCENARIOS) {
      const { decision, confidence, triggered } = evaluationOf(untouched, entryKey);
      expect({ decision, confidence, triggered }, key).toEqual(EXPECTED[key]);
    }
  });

  it("approves everything that is not a scenario, apart from the third tablet order", () => {
    const scripted = new Set<string>(SCENARIOS.map(({ entryKey }) => entryKey));
    const stopped = INCOMING.filter(({ key }) => !scripted.has(key) && evaluationOf(untouched, key).decision !== "APPROVE");
    expect(stopped.map(({ key }) => key)).toEqual(["tablets-buffalo"]);
    expect(evaluationOf(untouched, "tablets-buffalo"))
      .toMatchObject({ decision: "REVIEW", confidence: 88, triggered: ["splitPurchase"] });
  });

  it("scores the duplicate credits at exactly 62% and says why", () => {
    const evaluation = evaluationOf(untouched, scenarioEntry("duplicate-credits").key);
    expect(evaluation).toMatchObject({ decision: "REVIEW", confidence: 62, risk: 75, usdCents: 4_800_00 });
    expect(evaluation.headline).toBe("Same item bought from OpenAI 3 days ago");
    expect(evaluation.confidenceLedger.map(({ points }) => points).toSorted((a, b) => a - b)).toEqual([-16, -12, -10]);
    expect(evaluation.reasons[0]).toContain("OpenAI");
    expect(evaluation.reasons[0]).toContain("$4,800.00");
  });

  it("brings the duplicate in at 10:46 AM and the evening ad order at 9:47 PM, all on the first day", () => {
    const { data, idOf } = untouched;
    const timeOf = (key: string) => formatStamp(data.requests[idOf(key)].submittedAt);
    expect(timeOf("github-december")).toBe("Dec 17, 2026, 10:43 AM ET");
    expect(timeOf("tokenquay-credits")).toBe("Dec 17, 2026, 10:46 AM ET");
    expect(timeOf("ads-evening")).toBe("Dec 17, 2026, 9:47 PM ET");
    const daytime = INCOMING.slice(0, INCOMING.findIndex(({ localTime }) => localTime));
    expect(daytime.every(({ key }) => localParts(data.requests[idOf(key)].submittedAt).dayKey === "2026-12-17")).toBe(true);
    expect(daytime.every(({ key }) => localParts(data.requests[idOf(key)].submittedAt).hour < 17)).toBe(true);
  });

  it("asks for two approvers above $10,000", () => {
    const { data, idOf } = untouched;
    const id = idOf(scenarioEntry("two-approvers").key);
    const approve = (from: WorkspaceData, reviewerId: string) =>
      applyCommand(from, { type: "approve", requestId: id, reviewerId, note: "Fine.", at: addMs(from.clock, MINUTE) });
    const once = approve(data, "marisol-vega");
    expect(once.reviews[id]).toBeUndefined();
    expect(() => approve(once, "marisol-vega")).toThrow();
    expect(approve(once, "tobias-lindqvist").reviews[id]).toMatchObject({ verdict: "APPROVED" });
  });
});

describe("in any order", () => {
  /** Some of the script, in any order, with people approving, denying or leaving what stops. */
  const sessions = fc.record({
    entries: fc.shuffledSubarray([...INCOMING], { minLength: 1 }),
    verdicts: fc.dictionary(
      fc.constantFrom(...INCOMING.map(({ key }) => key)),
      fc.constantFrom("approve" as const, "deny" as const),
    ),
  });
  const always = (check: (played: Played, entries: readonly IncomingEntry[]) => void) =>
    fc.assert(
      fc.property(sessions, ({ entries, verdicts }) => check(play(entries, (key) => verdicts[key] ?? null), entries)),
      cases(40),
    );

  it("gives each scenario its decision, and the duplicate credits exactly 62%", () => {
    // Order can change what surrounds a purchase, so only the first tablet scenario and later ones may gain a budget rule.
    always(({ data, idOf }, entries) => {
      for (const { key, entryKey } of SCENARIOS) {
        if (!entries.some((entry) => entry.key === entryKey)) continue;
        const { decision, triggered } = data.evaluations[idOf(entryKey)];
        expect(decision, key).toBe(EXPECTED[key].decision);
        const always = EXPECTED[key].triggered.filter((rule) => rule !== "monthlyBudget");
        expect(triggered, key).toEqual(expect.arrayContaining(always));
      }
      const hero = data.evaluations[idOf("tokenquay-credits")];
      if (hero) {
        expect(hero).toMatchObject({ decision: "REVIEW", confidence: 62, risk: 75 });
        expect(hero.triggered).toEqual(EXPECTED["duplicate-credits"].triggered);
      }
    });
  });

  it("keeps the audit chain intact and every month's statement footed", () => {
    always(({ data }) => {
      expect(verifyChain(data.audit)).toEqual({ ok: true, checked: data.audit.length });
      const { byOutcome, committed, waiting, denied, requested } = statement(data, { monthKey: "2026-12" });
      const parts = Object.values(byOutcome);
      expect(parts.reduce((total, part) => total + part.usdCents, 0)).toBe(requested.usdCents);
      expect(committed.usdCents + waiting.usdCents + denied.usdCents).toBe(requested.usdCents);
    });
  });
});

describe("arrival times", () => {
  const at = (clock: string, entry: Pick<IncomingEntry, "minutes" | "localTime">, gap?: number) =>
    formatStamp(arrivalTime(fromLocal(clock), entry, gap));

  it("follow the clock during the working day", () => {
    expect(at("2026-12-17 10:40", { minutes: 3 })).toBe("Dec 17, 2026, 10:43 AM ET");
    expect(at("2026-12-17 10:40", { minutes: 9 }, 2)).toBe("Dec 17, 2026, 10:42 AM ET");
  });

  it("wait for the next working morning after hours and at the weekend", () => {
    expect(at("2026-12-17 17:44", { minutes: 5 })).toBe("Dec 18, 2026, 8:05 AM ET");
    expect(at("2026-12-17 21:47", { minutes: 5 })).toBe("Dec 18, 2026, 8:05 AM ET");
    expect(at("2026-12-18 06:30", { minutes: 5 })).toBe("Dec 18, 2026, 8:05 AM ET");
    expect(at("2026-12-18 20:00", { minutes: 5 })).toBe("Dec 21, 2026, 8:05 AM ET");
    expect(at("2026-12-19 11:00", { minutes: 5 })).toBe("Dec 21, 2026, 8:05 AM ET");
  });

  it("wait for a set time of day when the purchase has one", () => {
    expect(at("2026-12-17 10:40", { minutes: 5, localTime: "21:47" })).toBe("Dec 17, 2026, 9:47 PM ET");
    expect(at("2026-12-17 21:47", { minutes: 5, localTime: "21:47" })).toBe("Dec 18, 2026, 9:47 PM ET");
    expect(formatTime(arrivalTime(fromLocal("2027-03-13 22:00"), { minutes: 5, localTime: "21:47" }))).toBe("9:47 PM");
  });
});

describe("the scenario menu", () => {
  it("names each scenario once, with a short label and one plain line", () => {
    expect(new Set(SCENARIOS.map(({ key }) => key)).size).toBe(SCENARIOS.length);
    expect(new Set(SCENARIOS.map(({ label }) => label)).size).toBe(SCENARIOS.length);
    for (const { key, entryKey, label, watch } of SCENARIOS) {
      expect(INCOMING_BY_KEY[entryKey], key).toBeDefined();
      expect(label.length, label).toBeLessThanOrEqual(30);
      expect(watch.length, watch).toBeLessThanOrEqual(110);
      expect(`${label}. ${watch}`).not.toMatch(BANNED_IN_TEXT);
      expect(watch).toMatch(/^[A-Z].*\.$/);
    }
  });

  it("lists them in the order they arrive", () => {
    const positions = SCENARIOS.map(({ entryKey }) => INCOMING.findIndex(({ key }) => key === entryKey));
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
  });
});
