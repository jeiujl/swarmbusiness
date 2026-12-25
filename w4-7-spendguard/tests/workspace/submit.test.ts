import { describe, expect, it } from "vitest";
import { GENESIS_HASH, verifyChain } from "@/lib/audit";
import { COMPANY } from "@/lib/data/company";
import { contextFor, ENGINE_NAME, evaluate } from "@/lib/engine";
import { addMs, fromLocal, MINUTE } from "@/lib/time";
import type { Command } from "@/lib/workspace/commands";
import { nextRequestId } from "@/lib/workspace/commands";
import { createWorkspace } from "@/lib/workspace/create";
import { AGENTS, policyWith, request, REVIEWERS, VENDORS } from "../engine/support";
import { emptyWorkspace, lastEvent, OPENED, refusal, run, submit } from "./support";

const at = fromLocal("2026-06-02 10:00");

describe("createWorkspace", () => {
  it("opens with an empty record and one audit event that says the data is simulated", () => {
    const data = emptyWorkspace();
    expect(data).toMatchObject({
      requests: {},
      order: [],
      evaluations: {},
      reviews: {},
      caseEvents: {},
      clock: OPENED,
    });
    expect(data.policyHistory).toEqual([data.policy]);
    expect(data.audit).toHaveLength(1);
    expect(data.audit[0]).toMatchObject({
      seq: 1,
      at: OPENED,
      kind: "system.seeded",
      actor: { type: "system", name: "SpendGuard" },
      detail: "Simulated demo data — no real payments.",
      prevHash: GENESIS_HASH,
    });
  });

  it("takes agents and vendors as lists or keyed by id", () => {
    const setup = { company: COMPANY, reviewers: REVIEWERS, policy: policyWith(), clock: OPENED };
    const fromLists = createWorkspace({ ...setup, agents: Object.values(AGENTS), vendors: Object.values(VENDORS) });
    expect(fromLists).toEqual(createWorkspace({ ...setup, agents: AGENTS, vendors: VENDORS }));
    expect(fromLists.agents.travel.name).toBe("Travel Desk Agent");
  });
});

describe("submit", () => {
  it("records the request, its evaluation and one audit event, and moves the clock", () => {
    const command = submit({ id: "REQ-1001", submittedAt: at });
    const data = run(emptyWorkspace(), command);

    expect(data.order).toEqual(["REQ-1001"]);
    expect(data.requests["REQ-1001"]).toEqual(command.request);
    expect(data.evaluations["REQ-1001"]).toEqual(evaluate(command.request, contextFor(data, command.request), at));
    expect(data.clock).toBe(at);
    expect(data.audit).toHaveLength(2);
    expect(verifyChain(data.audit)).toEqual({ ok: true, checked: 2 });
  });

  it("writes the decision, the reasons and the simulated payment to the audit log", () => {
    const familiar = [60, 90, 120].map((minutes) =>
      submit({ submittedAt: addMs(OPENED, minutes * MINUTE), billingCycle: "usage", amountCents: 90_00 }),
    );
    const history = run(
      emptyWorkspace(),
      ...familiar.map((command, index) => ({ ...command, request: { ...command.request, itemKey: `setup-${index}` } })),
    );

    const approved = run(
      history,
      submit({
        id: "REQ-1201",
        submittedAt: at,
        amountCents: 40_00,
        item: "Uptime checks, 10 monitors",
        itemKey: "uptime",
      }),
    );
    expect(lastEvent(approved)).toMatchObject({
      kind: "request.decided",
      at,
      actor: { type: "engine", name: ENGINE_NAME, title: null },
      summary: "The rules approved the Dev Infra Agent's $40.00 purchase from Datadog.",
      requestId: "REQ-1201",
      vendorId: "datadog",
      agentId: "dev-infra",
      decision: "APPROVE",
      confidence: approved.evaluations["REQ-1201"].confidence,
      usdCents: 40_00,
    });
    expect(lastEvent(approved).detail).toMatch(/^Uptime checks, 10 monitors\. .*Simulated payment SIM-1201\.$/);

    const waiting = run(history, submit({ id: "REQ-1202", submittedAt: at, amountCents: 7_200_00 }));
    expect(lastEvent(waiting)).toMatchObject({
      summary: "The rules sent the Dev Infra Agent's $7,200.00 purchase from Datadog to review.",
      decision: "REVIEW",
    });
    expect(lastEvent(waiting).detail).toContain(waiting.evaluations["REQ-1202"].reasons[0]);
    expect(lastEvent(waiting).detail).not.toContain("SIM-");

    const denied = run(
      history,
      submit({ id: "REQ-1203", submittedAt: at, vendorId: "leadmoor", category: "data", amountCents: 1_950_00 }),
    );
    expect(lastEvent(denied)).toMatchObject({
      summary: "The rules denied the Dev Infra Agent's $1,950.00 purchase from Leadmoor Direct.",
      decision: "DENY",
    });
  });

  it("keeps the log in order when a request is dated before the last event", () => {
    const later = run(emptyWorkspace(), submit({ submittedAt: at }));
    const early = submit({ submittedAt: addMs(at, -30 * MINUTE) });
    const data = run(later, early);
    expect(data.clock).toBe(at);
    expect(lastEvent(data).at).toBe(at);
    expect(data.requests[early.request.id].submittedAt).toBe(early.request.submittedAt);
    expect(data.evaluations[early.request.id].evaluatedAt).toBe(at);
  });

  it("refuses what cannot be recorded, and says why", () => {
    const data = run(emptyWorkspace(), submit({ id: "REQ-1001", submittedAt: at }));
    const refused = (overrides: Parameters<typeof request>[0]) => {
      const { code, message } = refusal(data, submit({ submittedAt: at, ...overrides }));
      return `${code}: ${message}`;
    };
    expect(refused({ id: "REQ-1001" })).toBe("conflict: REQ-1001 has already been submitted.");
    expect(refused({ id: " " })).toBe("invalid: The request needs an id.");
    expect(refused({ agentId: "night-desk" })).toBe('not_found: There is no agent "night-desk" in this workspace.');
    expect(refused({ vendorId: "nobody" })).toBe('not_found: There is no vendor "nobody" in this workspace.');
    expect(refused({ vendorId: "toString" })).toBe('not_found: There is no vendor "toString" in this workspace.');
    for (const amountCents of [0, -500, 12.5, Number.NaN, Number.MAX_SAFE_INTEGER * 2]) {
      expect(refused({ amountCents })).toBe("invalid: Enter an amount above zero, in whole cents.");
    }
    expect(refused({ item: "  " })).toBe("invalid: Say what is being bought.");
    expect(refused({ itemKey: "" })).toBe(
      "invalid: The request needs an item key, so it can be compared with earlier purchases.",
    );
    expect(refused({ submittedAt: "yesterday" })).toBe(
      'invalid: "yesterday" is not a valid time. Use UTC, like 2026-12-17T15:40:00.000Z.',
    );
    expect(refused({ submittedAt: "2026-06-02T10:00:00-04:00" })).toMatch(/^invalid: /);
    expect(refused({ currency: "CHF" as "EUR" })).toBe("invalid: There is no exchange rate for CHF.");
    expect(refused({ category: "yachts" as "travel" })).toBe('invalid: "yachts" is not a category SpendGuard knows.');
    expect(refused({ renewalOf: "REQ-9999" })).toBe("not_found: The request refers to REQ-9999, which does not exist.");
    expect(refused({ linkedRequestIds: ["REQ-1001", "REQ-8888"] })).toBe(
      "not_found: The request refers to REQ-8888, which does not exist.",
    );
  });
});

describe("applyCommand", () => {
  it("refuses a command it does not know, such as one the browser stored under another release", () => {
    const stored = JSON.parse(`{"type":"renameVendor","at":"${at}"}`) as Command;
    expect(refusal(emptyWorkspace(), stored)).toMatchObject({
      code: "invalid",
      message: 'SpendGuard has no command called "renameVendor".',
    });
  });
});

describe("nextRequestId", () => {
  it("continues after the highest number, whatever the order", () => {
    expect(nextRequestId(emptyWorkspace())).toBe("REQ-1001");
    const ids = ["REQ-1204", "REQ-1200", "from-the-api"];
    const data = run(emptyWorkspace(), ...ids.map((id): Command => submit({ id, submittedAt: at })));
    expect(nextRequestId(data)).toBe("REQ-1205");
  });
});
