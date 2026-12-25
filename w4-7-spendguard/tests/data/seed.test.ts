import { describe, expect, it } from "vitest";
import { agentMonths, decisionMix, isCommitted, monthKeys, outcomeOf, statement, waitingList } from "@/lib/analytics";
import { GENESIS_HASH, verifyChain } from "@/lib/audit";
import { DEMO_NOW } from "@/lib/data/company";
import { LEDGER } from "@/lib/data/ledger";
import { buildSeed, getSeed, seedWorkspace } from "@/lib/data/seed";
import { DEFAULT_APPROVALS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { fromLocal } from "@/lib/time";
import { nextRequestId } from "@/lib/workspace/commands";
import { entryOf, evaluationOf, idOf, keyOf, SEED } from "./support";

/** What still needs a person when the demo opens, by exposure. */
const WAITING = [
  "savings-plan", "steer-tires", "driver-class-rooms", "uk-shipper-survey", "twilio-2026-12-17", "haulwick-posting",
  "ice-melt",
];

const DENIED_BY_THE_RULES = [
  "referral-gift-cards", "banner-network", "copier-toner-july", "license-keys", "contact-list-september",
  "domain-renewal-letter", "banner-network-again", "fuel-cards", "copier-toner-october", "network-refresh",
  "token-purchase", "gift-boxes", "remote-desktop-keys", "raffle-gift-cards", "course-gift-cards",
  "course-gift-cards-again", "forklift-workbooks",
];

describe("the history", () => {
  it("decides every purchase the way the story says", () => {
    for (const { key, verdicts } of LEDGER) {
      const expected = verdicts || WAITING.includes(key) ? "REVIEW" : DENIED_BY_THE_RULES.includes(key) ? "DENY" : "APPROVE";
      expect(evaluationOf(key).decision, key).toBe(expected);
    }
  });

  it("leaves seven purchases waiting, and nothing else", () => {
    expect(waitingList(SEED).map(({ request }) => keyOf(request.id))).toEqual(WAITING);
    for (const { key, verdicts } of LEDGER) {
      const isFinal = SEED.reviews[idOf(key)] !== undefined;
      expect(isFinal, key).toBe(verdicts !== undefined && !WAITING.includes(key));
    }
  });

  it("passes about three quarters by the rules", () => {
    const { APPROVE, REVIEW, DENY } = decisionMix(SEED);
    expect(APPROVE.count + REVIEW.count + DENY.count).toBe(LEDGER.length);
    expect(APPROVE.count / LEDGER.length).toBeGreaterThan(0.72);
    expect(APPROVE.count / LEDGER.length).toBeLessThan(0.79);
  });

  it("shows every kind of outcome in every full month since the policy settled", () => {
    for (const monthKey of ["2026-09", "2026-10", "2026-11", "2026-12"]) {
      const { byOutcome } = statement(SEED, { monthKey });
      for (const outcome of ["auto-approved", "approved-by-reviewer", "auto-denied", "denied-by-reviewer"] as const) {
        expect(byOutcome[outcome].count, `${outcome} in ${monthKey}`).toBeGreaterThan(0);
      }
    }
  });

  it("buys the annual OpenAI credits on Monday, December 14, at 10:12 AM", () => {
    const request = SEED.requests[idOf("llm-credits")];
    expect(request).toMatchObject({
      vendorId: "openai", agentId: "procurement", item: "LLM API credits, annual prepay", amountCents: 4_800_00,
      submittedAt: fromLocal("2026-12-14 10:12"),
    });
    expect(evaluationOf("llm-credits").decision).toBe("APPROVE");
  });

  it("has five identical GitHub payments behind the routine renewal", () => {
    const payments = LEDGER.filter(({ key }) => key.startsWith("github-"));
    expect(payments.map(({ amountCents }) => amountCents)).toEqual([40_00, 40_00, 40_00, 40_00, 40_00]);
  });
});

describe("the policy versions", () => {
  const [first, second, third] = SEED.policyHistory;
  const bought = (from: string, to: string) =>
    LEDGER.filter(({ at, key }) => at >= from && at < to && isCommitted(outcomeOf(SEED, idOf(key))));

  it("are three, published on working days, and the live one is the default", () => {
    expect(SEED.policyHistory.map(({ version }) => version)).toEqual([1, 2, 3]);
    expect(SEED.policyHistory.map(({ publishedAt }) => publishedAt))
      .toEqual(["2026-07-01 07:45", "2026-09-01 14:30", "2026-11-02 15:10"].map((time) => fromLocal(time)));
    expect(SEED.policy).toBe(third);
    expect(third.rules).toEqual(DEFAULT_RULES);
    expect(third.approvals).toEqual(DEFAULT_APPROVALS);
  });

  it("gives reasons for version 2 that the ledger bears out", () => {
    const [oldLimit, newLimit] = [first, second].map(({ rules }) => rules.transactionLimit.reviewAboveCents);
    const inBetween = bought("2026-07-01", "2026-09-01").filter(({ key }) => {
      const { usdCents } = evaluationOf(key);
      return usdCents > oldLimit && usdCents <= newLimit;
    });
    expect(second.note)
      .toContain(`All ${inBetween.length} purchases between $2,500 and $5,000 in July and August were approved`);
    const asked = LEDGER.filter(({ key, at }) =>
      at < "2026-09-01" && evaluationOf(key).usdCents > 2_500_00 && evaluationOf(key).usdCents <= 5_000_00);
    expect(asked).toHaveLength(inBetween.length);

    const [office, procurement] = [entryOf("labels-office"), entryOf("labels-procurement")];
    expect([office.itemKey, office.amountCents]).toEqual([procurement.itemKey, procurement.amountCents]);
    expect([office.at.slice(0, 10), procurement.at.slice(0, 10)]).toEqual(["2026-08-05", "2026-08-17"]);
    expect(second.note).toContain("the same labels 12 days apart");
    expect(second.rules.duplicateWindow.days).toBe(14);
  });

  it("gives reasons for version 3 that the ledger bears out", () => {
    const scanners = ["dock-scanners", "scanner-accessories", "scanner-service"].map(evaluationOf);
    expect(scanners.every(({ decision }) => decision === "APPROVE")).toBe(true);
    expect(scanners.reduce((total, { usdCents }) => total + usdCents, 0)).toBeGreaterThan(5_000_00);
    expect(evaluationOf("ads-weekend").decision).toBe("APPROVE");
    expect(evaluationOf("laptops-october").usdCents).toBe(12_232_00);
    expect(third.note).toContain("$12,232 of laptops");
  });
});

describe("the vendors and agents over time", () => {
  const eventsOf = (kind: string) => SEED.audit.filter((event) => event.kind === kind);

  it("approves two local suppliers, blocks Leadmoor and freezes the Learning Agent", () => {
    expect(SEED.vendors.swatara.status).toBe("approved");
    expect(SEED.vendors["kettle-and-crate"].status).toBe("approved");
    expect(SEED.vendors.leadmoor).toMatchObject({ status: "blocked", statusChangedBy: "Ifeoma Okafor" });
    expect(Object.values(SEED.agents).filter(({ frozen }) => frozen).map(({ id }) => id)).toEqual(["learning"]);
    expect(eventsOf("agent.frozen")).toHaveLength(1);
    expect(eventsOf("agent.frozen")[0].at > SEED.requests[idOf("course-gift-cards-again")].submittedAt).toBe(true);
  });

  it("tells a story about gift cards that adds up", () => {
    const attempts = [idOf("course-gift-cards"), idOf("course-gift-cards-again")];
    const [first, again] = attempts.map((id) => SEED.requests[id].submittedAt);
    expect((Date.parse(again) - Date.parse(first)) / 60_000).toBe(14);
    expect(eventsOf("agent.frozen")[0].detail).toContain("twice in 14 minutes");
    const tried = LEDGER.filter(({ vendor, at }) => vendor === "perkwillow" && at < "2026-12-09");
    expect(new Set(tried.map(({ agent }) => agent)).size).toBe(3);
    expect(tried.every(({ key }) => evaluationOf(key).decision === "DENY")).toBe(true);
    expect(SEED.vendors.perkwillow).toMatchObject({ riskLevel: "high", riskNote: expect.stringContaining("Three agents") });
  });

  it("exports a report in the first days of every month", () => {
    expect(eventsOf("export.created").map(({ at }) => at.slice(0, 10)))
      .toEqual(["2026-08-03", "2026-09-01", "2026-10-01", "2026-11-02", "2026-12-01"]);
  });
});

describe("the December budgets", () => {
  const december = new Map(agentMonths(SEED, "2026-12").map((month) => [month.agentId, month]));
  const usedPct = (agentId: string) => Math.round(december.get(agentId)?.usedPct ?? 0);

  it("range from comfortable to nearly spent, with one over", () => {
    expect(usedPct("procurement")).toBe(24);
    expect(usedPct("dev-infra")).toBe(26);
    expect(usedPct("recruiting")).toBe(85);
    expect(usedPct("office-ops")).toBe(108);
    const overBudget = [...december.values()].filter((month) => month.usedPct > 100);
    expect(overBudget.map(({ agentId }) => agentId)).toEqual(["office-ops"]);
  });

  it("never passed a budget in any month without a person's approval", () => {
    for (const monthKey of monthKeys(SEED)) {
      for (const { agentId, budgetCents, committedCents } of agentMonths(SEED, monthKey)) {
        if (committedCents <= budgetCents) continue;
        const allowed = SEED.order.some((id) => {
          const review = SEED.reviews[id];
          return SEED.requests[id].agentId === agentId && SEED.requests[id].submittedAt.startsWith(monthKey)
            && review?.verdict === "APPROVED" && SEED.evaluations[id].triggered.includes("monthlyBudget");
        });
        expect(allowed, `${agentId} in ${monthKey}`).toBe(true);
      }
    }
  });
});

describe("the seed itself", () => {
  it("has an intact audit chain that starts with one opening event", () => {
    expect(verifyChain(SEED.audit)).toEqual({ ok: true, checked: SEED.audit.length });
    expect(SEED.audit[0]).toMatchObject({ kind: "system.seeded", prevHash: GENESIS_HASH });
    expect(SEED.audit.filter(({ kind }) => kind === "system.seeded")).toHaveLength(1);
    const times = SEED.audit.map(({ at }) => at);
    expect(times).toEqual(times.toSorted());
  });

  it("opens on Thursday, December 17, at 10:40 AM, ready for the next request", () => {
    expect(SEED.clock).toBe(DEMO_NOW);
    expect(SEED.clock).toBe(fromLocal("2026-12-17 10:40"));
    expect(nextRequestId(SEED)).toBe(`REQ-${1001 + LEDGER.length}`);
    expect(seedWorkspace()).toBe(getSeed().data);
  });

  it("marks what happened before the demo as history", () => {
    expect(new Set(Object.values(SEED.requests).map(({ source }) => source))).toEqual(new Set(["history"]));
  });

  it("is the same every time it is built", () => {
    const again = buildSeed();
    expect(again.data).toEqual(SEED);
    expect(again.fingerprint).toBe(getSeed().fingerprint);
    expect(JSON.parse(JSON.stringify(again.data))).toEqual(SEED);
  });

  // Node before 22.19 cannot measure one thread, and time on the clock would also count whatever else the machine is doing.
  it.skipIf(!("threadCpuUsage" in process))("builds in well under 200 ms", () => {
    const runs = Array.from({ length: 5 }, () => {
      const before = process.threadCpuUsage();
      buildSeed();
      const { user, system } = process.threadCpuUsage(before);
      return (user + system) / 1_000;
    });
    expect(Math.min(...runs)).toBeLessThan(200);
  });
});
