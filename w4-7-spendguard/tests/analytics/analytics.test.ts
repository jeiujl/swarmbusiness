import { describe, expect, it } from "vitest";
import {
  agentMonth, agentMonths, cumulativeSpend, currentDayKey, currentMonthKey, decisionMix, exposureCents, filterRows,
  isCommitted, ledgerRows, monthKeys, OUTCOME_LABEL, outcomeOf, OUTCOMES, ruleHits, statement, vendorSummaries,
  vendorSummary, waitingList, type LedgerFilter,
} from "@/lib/analytics";
import { RULE_ORDER } from "@/lib/policy/rules";
import { addMs, localParts, MINUTE } from "@/lib/time";
import type { WorkspaceData } from "@/lib/types";
import { applyCommand } from "@/lib/workspace/commands";
import { idOf, keyOf, SEED } from "../data/support";

const MONTHS = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
const AGENT_IDS = Object.keys(SEED.agents);
const DECEMBER = { monthKey: "2026-12" };

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** Adds the rows up the long way, straight from the requests, to check the module against. */
function addUp(data: WorkspaceData, { monthKey, agentId, vendorId }: LedgerFilter, outcomes: readonly string[]): number {
  return sum(
    data.order
      .filter((id) => {
        const request = data.requests[id];
        return (!monthKey || localParts(request.submittedAt).monthKey === monthKey)
          && (!agentId || request.agentId === agentId)
          && (!vendorId || request.vendorId === vendorId)
          && outcomes.includes(outcomeOf(data, id));
      })
      .map((id) => data.evaluations[id].usdCents),
  );
}

describe("outcomes", () => {
  it("are named the same everywhere, in the order money is spent, undecided and stopped", () => {
    expect(OUTCOMES.map((outcome) => OUTCOME_LABEL[outcome])).toEqual([
      "Approved by the rules", "Approved by a person", "Waiting for review", "Denied by the rules", "Denied by a person",
    ]);
  });

  it("come from the person's verdict first and the recorded decision second", () => {
    expect(outcomeOf(SEED, idOf("llm-credits"))).toBe("auto-approved");
    expect(outcomeOf(SEED, idOf("conference-booth"))).toBe("approved-by-reviewer");
    expect(outcomeOf(SEED, idOf("savings-plan"))).toBe("waiting");
    expect(outcomeOf(SEED, idOf("gift-boxes"))).toBe("auto-denied");
    expect(outcomeOf(SEED, idOf("homepage-takeover"))).toBe("denied-by-reviewer");
    expect(OUTCOMES.filter(isCommitted)).toEqual(["auto-approved", "approved-by-reviewer"]);
    expect(() => outcomeOf(SEED, "REQ-1")).toThrow("REQ-1");
  });
});

describe("the statement", () => {
  it("shows December as the demo opens, to the cent", () => {
    const { byOutcome, committed, waiting, denied, requested } = statement(SEED, DECEMBER);
    expect(byOutcome).toEqual({
      "auto-approved": { count: 39, usdCents: 44_853_43 },
      "approved-by-reviewer": { count: 2, usdCents: 4_952_50 },
      waiting: { count: 7, usdCents: 24_378_50 },
      "auto-denied": { count: 3, usdCents: 1_115_40 },
      "denied-by-reviewer": { count: 3, usdCents: 9_247_00 },
    });
    expect(committed).toEqual({ count: 41, usdCents: 49_805_93 });
    expect(waiting).toEqual({ count: 7, usdCents: 24_378_50 });
    expect(denied).toEqual({ count: 6, usdCents: 10_362_40 });
    expect(requested).toEqual({ count: 54, usdCents: 84_546_83 });
  });

  it("foots exactly for every month, agent and vendor, and agrees with the long way round", () => {
    const filters: LedgerFilter[] = [
      {},
      ...MONTHS.map((monthKey) => ({ monthKey })),
      ...AGENT_IDS.flatMap((agentId) => [{ agentId }, ...MONTHS.map((monthKey) => ({ agentId, monthKey }))]),
      ...Object.keys(SEED.vendors).map((vendorId) => ({ vendorId })),
    ];
    for (const filter of filters) {
      const name = JSON.stringify(filter);
      const { byOutcome, committed, waiting, denied, requested } = statement(SEED, filter);
      for (const field of ["count", "usdCents"] as const) {
        expect(sum(OUTCOMES.map((outcome) => byOutcome[outcome][field])), name).toBe(requested[field]);
        expect(committed[field] + waiting[field] + denied[field], name).toBe(requested[field]);
      }
      for (const outcome of OUTCOMES) expect(byOutcome[outcome].usdCents, name).toBe(addUp(SEED, filter, [outcome]));
    }
  });

  it("splits into months and agents without losing a cent", () => {
    const whole = statement(SEED).requested;
    expect(whole.count).toBe(SEED.order.length);
    expect(sum(MONTHS.map((monthKey) => statement(SEED, { monthKey }).requested.usdCents))).toBe(whole.usdCents);
    expect(sum(AGENT_IDS.map((agentId) => statement(SEED, { agentId }).requested.usdCents))).toBe(whole.usdCents);
    expect(sum(vendorSummaries(SEED).map(({ requestCount }) => requestCount))).toBe(whole.count);
  });

  it("moves money from waiting to approved when a person decides", () => {
    const after = applyCommand(SEED, {
      type: "approve", requestId: idOf("ice-melt"), reviewerId: "marisol-vega",
      note: "Snow is coming.", at: addMs(SEED.clock, MINUTE),
    });
    const [was, is] = [statement(SEED, DECEMBER), statement(after, DECEMBER)];
    expect(is.waiting.usdCents).toBe(was.waiting.usdCents - 394_60);
    expect(is.byOutcome["approved-by-reviewer"].usdCents).toBe(was.byOutcome["approved-by-reviewer"].usdCents + 394_60);
    expect(is.requested).toEqual(was.requested);
  });

  it("is empty, not broken, where nothing happened", () => {
    expect(statement(SEED, { monthKey: "2026-06" }).requested).toEqual({ count: 0, usdCents: 0 });
    expect(statement(SEED, { vendorId: "tokenquay" }).requested).toEqual({ count: 0, usdCents: 0 });
  });

  it("counts the rules' own decisions separately from what people made of them", () => {
    const { APPROVE, REVIEW, DENY } = decisionMix(SEED, DECEMBER);
    const { byOutcome } = statement(SEED, DECEMBER);
    expect(APPROVE).toEqual(byOutcome["auto-approved"]);
    expect(DENY).toEqual(byOutcome["auto-denied"]);
    const reviewed = [byOutcome.waiting, byOutcome["approved-by-reviewer"], byOutcome["denied-by-reviewer"]];
    expect(REVIEW.count).toBe(sum(reviewed.map(({ count }) => count)));
    expect(REVIEW.usdCents).toBe(sum(reviewed.map(({ usdCents }) => usdCents)));
  });
});

describe("months and days", () => {
  it("lists months newest first and knows today", () => {
    expect(monthKeys(SEED)).toEqual(MONTHS.toReversed());
    expect(currentMonthKey(SEED)).toBe("2026-12");
    expect(currentDayKey(SEED)).toBe("2026-12-17");
  });

  it("puts a late evening in the day and month people were in, not in UTC's", () => {
    const row = ledgerRows(SEED).find(({ request }) => request.id === idOf("stranded-driver-car"));
    expect(row?.request.submittedAt.startsWith("2026-12-01")).toBe(true);
    expect(row).toMatchObject({ dayKey: "2026-11-30", monthKey: "2026-11" });
  });
});

describe("agents", () => {
  it("compares each agent's month with its budget", () => {
    expect(agentMonth(SEED, "office-ops")).toEqual({
      agentId: "office-ops", monthKey: "2026-12", budgetCents: 4_500_00, committedCents: 4_860_55, remainingCents: -360_55,
      usedPct: (4_860_55 / 4_500_00) * 100, waitingCents: 394_60, deniedCents: 0, requestedCents: 5_255_15, requestCount: 5,
      approvalRatePct: 100,
    });
    expect(agentMonths(SEED).map(({ agentId }) => agentId)).toEqual(AGENT_IDS);
    expect(agentMonth(SEED, "learning"))
      .toMatchObject({ committedCents: 959_00, deniedCents: 1_115_40, approvalRatePct: 40 });
  });

  it("uses the budget that was in force that month", () => {
    expect(agentMonth(SEED, "marketing-ops", "2026-08").budgetCents).toBe(15_000_00);
    expect(agentMonth(SEED, "marketing-ops", "2026-09").budgetCents).toBe(18_000_00);
    expect(agentMonth(SEED, "fleet-ops", "2026-07").budgetCents).toBe(12_000_00);
    expect(agentMonth(SEED, "fleet-ops").budgetCents).toBe(14_000_00);
  });

  it("has no approval rate where nothing was decided", () => {
    expect(agentMonth(SEED, "learning", "2026-06").approvalRatePct).toBeNull();
  });

  it("adds spend up by day, to the month's total, and stops today", () => {
    for (const agentId of AGENT_IDS) {
      const days = cumulativeSpend(SEED, { agentId, monthKey: "2026-12" });
      expect(days).toHaveLength(17);
      const { committedCents } = agentMonth(SEED, agentId);
      expect(days[16]).toMatchObject({ day: 17, dayKey: "2026-12-17", totalCents: committedCents });
      const totals = days.map(({ totalCents }) => totalCents);
      expect(totals).toEqual(totals.toSorted((a, b) => a - b));
    }
    const november = cumulativeSpend(SEED, { monthKey: "2026-11" });
    expect(november).toHaveLength(30);
    expect(november[29].totalCents).toBe(statement(SEED, { monthKey: "2026-11" }).committed.usdCents);
  });
});

describe("the review queue", () => {
  it("puts the most money at stake first", () => {
    const queue = waitingList(SEED);
    expect(queue.map(({ exposureCents: exposure }) => exposure))
      .toEqual(queue.map(({ exposureCents: exposure }) => exposure).toSorted((a, b) => b - a));
    expect(queue[0]).toMatchObject({ exposureCents: 3_241_20, outcome: "waiting" });
    expect(exposureCents({ usdCents: 4_800_00, risk: 75 })).toBe(3_600_00);
  });

  it("shows who has already approved a purchase that needs two people", () => {
    const [first, ...others] = waitingList(SEED);
    expect(keyOf(first.request.id)).toBe("savings-plan");
    expect(first.firstApproval).toMatchObject({ kind: "first-approval", by: { name: "Ifeoma Okafor" } });
    expect(others.every(({ firstApproval }) => firstApproval === null)).toBe(true);
  });
});

describe("rule hits", () => {
  it("counts every trigger, most frequent first", () => {
    const hits = ruleHits(SEED);
    for (const { ruleId, count, usdCents, reviews, denials } of hits) {
      const stopped = SEED.order.filter((id) => SEED.evaluations[id].triggered.includes(ruleId));
      expect(count, ruleId).toBe(stopped.length);
      expect(usdCents, ruleId).toBe(sum(stopped.map((id) => SEED.evaluations[id].usdCents)));
      expect(reviews + denials, ruleId).toBe(count);
    }
    expect(hits.map(({ count }) => count)).toEqual(hits.map(({ count }) => count).toSorted((a, b) => b - a));
    const missing = RULE_ORDER.filter((ruleId) => !hits.some((hit) => hit.ruleId === ruleId));
    const triggeredOnce = new Set(Object.values(SEED.evaluations).flatMap(({ triggered }) => triggered));
    expect(missing).toEqual(RULE_ORDER.filter((ruleId) => !triggeredOnce.has(ruleId)));
  });
});

describe("vendors", () => {
  it("sums what each vendor sold, and to whom", () => {
    expect(vendorSummary(SEED, "openai"))
      .toMatchObject({ requestCount: 4, purchaseCount: 4, agentIds: ["procurement", "research"] });
    expect(vendorSummary(SEED, "leadmoor"))
      .toMatchObject({ requestCount: 2, purchaseCount: 1, committedCents: 1_450_00, deniedCents: 1_750_00 });
    expect(vendorSummary(SEED, "tokenquay")).toMatchObject({ requestCount: 0, firstPurchaseAt: null, lastRequestAt: null });
  });
});

describe("remembering results", () => {
  it("returns the same object for the same question, and a fresh one for new data", () => {
    expect(statement(SEED, { monthKey: "2026-12" })).toBe(statement(SEED, { monthKey: "2026-12" }));
    expect(filterRows(SEED, { agentId: "travel" })).toBe(filterRows(SEED, { agentId: "travel" }));
    const later = applyCommand(SEED, {
      type: "recordExport", label: "Test", reviewerId: "marisol-vega", at: addMs(SEED.clock, MINUTE),
    });
    expect(statement(later)).not.toBe(statement(SEED));
    expect(statement(later)).toEqual(statement(SEED));
  });
});
