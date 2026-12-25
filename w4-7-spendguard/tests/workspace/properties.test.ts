import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { verifyChain } from "@/lib/audit";
import { contextFor, evaluate } from "@/lib/engine";
import { RULE_ORDER } from "@/lib/policy/rules";
import type { Evaluation } from "@/lib/types";
import { applyCommand, type Command } from "@/lib/workspace/commands";
import { cases } from "../engine/cases";
import { ESTABLISHED, isWaiting, play, type Step, stories, waitingIn } from "./story";

/** Checks something on a hundred different stories of up to fifty commands each. */
const always = (check: (story: Step[]) => void) => fc.assert(fc.property(stories(), check), cases(100));

/** Every type of command there is. The compiler asks for a new one to be added here. */
const COMMANDS: Record<Command["type"], true> = {
  submit: true,
  approve: true,
  deny: true,
  publishPolicy: true,
  setVendorStatus: true,
  editVendorNote: true,
  addVendor: true,
  setAgentFrozen: true,
  recordExport: true,
};

/** A property only finds what its stories contain, so that is checked too. */
describe("the stories told here", () => {
  it("contain every command, every rule stopping something, and the moments where changes meet", async () => {
    const seen = new Set<string>();
    for (const story of await fc.sample(stories(), cases(100))) {
      play(story, (before, command, after) => {
        seen.add(command.type);
        const waiting = waitingIn(before);
        const settled = waiting.some(({ id }) => !after.reviews[id] && after.evaluations[id].decision !== "REVIEW");
        const ofFrozen = waiting.some(({ agentId }) => before.agents[agentId].frozen);
        if (command.type === "submit") {
          for (const ruleId of after.evaluations[command.request.id].triggered) seen.add(ruleId);
          if (command.request.submittedAt < before.clock) seen.add("a request that arrives late");
        }
        if (settled) seen.add(`${command.type} settles a waiting request`);
        if (ofFrozen) seen.add(`${command.type} while a frozen agent has something waiting`);
        if (after.audit.at(-1)?.kind === "review.first-approval") seen.add("first of two approvals");
      });
    }
    const expected = [
      ...Object.keys(COMMANDS),
      ...RULE_ORDER,
      ...["publishPolicy settles a waiting request", "setVendorStatus settles a waiting request"],
      ...["publishPolicy while a frozen agent has something waiting", "first of two approvals"],
      "a request that arrives late",
    ];
    expect(expected.filter((moment) => !seen.has(moment))).toEqual([]);
  });
});

describe("any sequence of valid commands", () => {
  it("keeps the audit chain intact, in order, with one decision event for every request", async () => {
    await always((story) => {
      const { data } = play(story);
      expect(verifyChain(data.audit)).toEqual({ ok: true, checked: data.audit.length });
      expect(data.audit.map((event) => event.at)).toEqual(data.audit.map((event) => event.at).toSorted());
      expect(data.audit.filter((event) => event.kind === "request.decided").map((event) => event.requestId)).toEqual(
        data.order,
      );
      expect(data.audit.at(-1)?.at).toBe(data.clock);
    });
  });

  it("only ever adds to the audit log, and never changes a decided request", async () => {
    await always((story) => {
      play(story, (before, _, after) => {
        expect(after.audit.length).toBeGreaterThan(before.audit.length);
        expect(after.audit.slice(0, before.audit.length)).toEqual(before.audit);
        for (const id of before.order) {
          expect(after.requests[id]).toBe(before.requests[id]);
          if (isWaiting(before, id)) continue;
          expect(after.evaluations[id]).toBe(before.evaluations[id]);
          expect(after.reviews[id]).toBe(before.reviews[id]);
        }
      });
    });
  });

  it("records exactly what the public engine says about each request at that moment", async () => {
    await always((story) => {
      play(story, (_, command, after) => {
        if (command.type !== "submit") return;
        const { request } = command;
        expect(after.evaluations[request.id]).toEqual(evaluate(request, contextFor(after, request), after.clock));
      });
    });
  });

  it("scores waiting requests again exactly as the public engine would", async () => {
    await always((story) => {
      play(story, (before, command, after) => {
        if (command.type !== "publishPolicy" && command.type !== "setVendorStatus") return;
        for (const request of waitingIn(before)) {
          if (after.evaluations[request.id] === before.evaluations[request.id]) continue;
          // Of a request and a change in the same instant, the workspace itself no longer says which came first.
          if (request.submittedAt === after.clock) continue;
          expect(after.evaluations[request.id]).toEqual(evaluate(request, contextFor(after, request), after.clock));
        }
      });
    });
  });

  it("never holds a freeze against a request that was already waiting", async () => {
    await always((story) => {
      play(story, (before, _, after) => {
        for (const { id } of waitingIn(before)) {
          const { checks } = after.evaluations[id];
          expect(checks.some(({ evidence }) => evidence?.kind === "scope" && evidence.frozen)).toBe(false);
        }
      });
    });
  });

  it("replays from its stored commands to the same workspace", async () => {
    await always((story) => {
      const { data, commands } = play(story);
      const stored: typeof commands = JSON.parse(JSON.stringify(commands));
      expect(stored.reduce(applyCommand, ESTABLISHED)).toEqual(data);
      expect(JSON.parse(JSON.stringify(data))).toEqual(data);
    });
  });
});

describe("every recorded evaluation", () => {
  it("adds up: twelve checks in order, a footed ledger, a decision that follows from the checks", async () => {
    await always((story) => {
      for (const evaluation of Object.values(play(story).data.evaluations)) expectConsistent(evaluation);
    });
  });
});

function expectConsistent(evaluation: Evaluation): void {
  const { checks, triggered, decision, risk, confidence, confidenceLedger, headline, reasons } = evaluation;
  expect(checks.map((check) => check.ruleId)).toEqual(RULE_ORDER);

  const stopping = checks.filter((check) => check.status === "review" || check.status === "deny");
  expect(triggered).toEqual(stopping.map((check) => check.ruleId));
  expect(decision).toBe(
    stopping.some((check) => check.status === "deny") ? "DENY" : stopping.length > 0 ? "REVIEW" : "APPROVE",
  );
  expect(risk).toBe(
    Math.min(
      100,
      checks.reduce((total, check) => total + check.risk, 0),
    ),
  );
  for (const check of checks) expect(check.risk > 0, check.ruleId).toBe(stopping.includes(check));

  expect(confidenceLedger.reduce((total, line) => total + line.points, 100)).toBe(confidence);
  expect(confidenceLedger.every((line) => line.points < 0)).toBe(true);
  expect(new Set(confidenceLedger.map((line) => line.id)).size).toBe(confidenceLedger.length);
  expect(confidence).toBeGreaterThanOrEqual(5);
  expect(confidence).toBeLessThanOrEqual(99);

  expect(headline.length).toBeGreaterThan(0);
  expect(headline.length, headline).toBeLessThanOrEqual(64);
  expect(headline).not.toMatch(/\.$/);
  expect(reasons.length).toBeGreaterThan(0);
  if (decision === "APPROVE") expect(reasons.length).toBeLessThanOrEqual(3);
  else expect(new Set(reasons)).toEqual(new Set(stopping.map((check) => check.finding)));
  for (const sentence of [...reasons, ...checks.map((check) => check.finding)]) {
    expect(sentence).toMatch(/^[A-Z].*\.$/);
    expect(sentence).not.toMatch(/undefined|NaN|null|Infinity| {2}|\.\.|!/);
  }
}
