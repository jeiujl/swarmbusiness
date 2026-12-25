import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { appendEvent, GENESIS_HASH, sha256Hex, verifyChain } from "@/lib/audit";
import type { AuditEvent } from "@/lib/types";
import { cases } from "../engine/cases";

type Draft = Omit<AuditEvent, "seq" | "prevHash" | "hash">;

const draft = (overrides: Partial<Draft> = {}): Draft => ({
  at: "2026-12-17T15:46:00.000Z",
  kind: "request.decided",
  actor: { type: "engine", name: "SpendGuard rules 1.0", title: null },
  summary: "The rules approved the Dev Infra Agent's $40.00 purchase from GitHub.",
  detail: "Renewal at the usual price.",
  requestId: "REQ-1200",
  vendorId: "github",
  agentId: "dev-infra",
  decision: "APPROVE",
  confidence: 99,
  usdCents: 40_00,
  ...overrides,
});

const chain = (drafts: Draft[]): AuditEvent[] =>
  drafts.reduce<AuditEvent[]>((log, item) => [...log, appendEvent(log, item)], []);

const log = chain([
  draft(),
  draft({ detail: null, usdCents: null }),
  draft({ summary: "Marisol Vega froze the Travel Desk Agent." }),
]);

describe("appendEvent", () => {
  it("starts from a genesis hash of 64 zeros", () => {
    expect(GENESIS_HASH).toBe("0".repeat(64));
    expect(log[0]).toMatchObject({ seq: 1, prevHash: GENESIS_HASH });
  });

  it("links each event to the one before", () => {
    expect(log.map((event) => event.seq)).toEqual([1, 2, 3]);
    expect(log[1].prevHash).toBe(log[0].hash);
    expect(log[2].prevHash).toBe(log[1].hash);
  });

  it("does not depend on the order in which fields were written", () => {
    const { at, ...rest } = draft();
    const { name, ...actor } = rest.actor;
    expect(appendEvent([], { ...rest, actor: { ...actor, name }, at }).hash).toBe(log[0].hash);
  });

  it("hashes the documented form, so anyone can check it with their own tools", () => {
    const canonical =
      '{"seq":1,"at":"2026-12-17T15:46:00.000Z","kind":"request.decided","actor":{"type":"engine","name":"SpendGuard rules 1.0","title":null},' +
      '"summary":"The rules approved the Dev Infra Agent\'s $40.00 purchase from GitHub.","detail":"Renewal at the usual price.",' +
      '"requestId":"REQ-1200","vendorId":"github","agentId":"dev-infra","decision":"APPROVE","confidence":99,"usdCents":4000,' +
      `"prevHash":"${GENESIS_HASH}"}`;
    expect(log[0].hash).toBe(sha256Hex(canonical));
  });
});

describe("verifyChain", () => {
  it("accepts an empty and an untouched log", () => {
    expect(verifyChain([])).toEqual({ ok: true, checked: 0 });
    expect(verifyChain(log)).toEqual({ ok: true, checked: 3 });
  });

  it("points at the event that was changed", () => {
    const forged = log.map((event) => (event.seq === 2 ? { ...event, usdCents: 1 } : event));
    expect(verifyChain(forged)).toEqual({
      ok: false,
      checked: 1,
      brokenAt: 2,
      reason: "Event 2 was changed after it was recorded: its contents no longer match its hash.",
    });
  });

  it("notices a removed, repeated or reordered event", () => {
    expect(verifyChain([log[0], log[2]])).toMatchObject({ ok: false, brokenAt: 2 });
    expect(verifyChain([log[0], log[0], log[1]])).toMatchObject({ ok: false, brokenAt: 2 });
    expect(verifyChain([log[1], log[0], log[2]])).toMatchObject({ ok: false, brokenAt: 1 });
    expect(verifyChain(log.slice(1))).toMatchObject({ ok: false, brokenAt: 1 });
  });

  it("notices that the first event is gone, even when the next one was linked and hashed to hide it", () => {
    const relinked = appendEvent([{ ...log[0], hash: GENESIS_HASH }], draft());
    expect(verifyChain([relinked])).toEqual({
      ok: false,
      checked: 0,
      brokenAt: 1,
      reason: "Event 1 is missing or out of order: event 2 is in its place.",
    });
  });

  it("notices an event that was changed and given a fresh hash, at the next link", () => {
    const rewritten = appendEvent([log[0]], draft({ usdCents: 1 }));
    expect(verifyChain([log[0], rewritten, log[2]])).toMatchObject({ ok: false, checked: 2, brokenAt: 3 });
  });

  it("breaks at the event whenever any field of any event changes", async () => {
    const text = fc.string({ maxLength: 12 });
    const drafts = fc.array(
      fc.record({
        at: fc.constantFrom("2026-12-17T15:46:00.000Z", "2026-12-17T15:50:00.000Z"),
        kind: fc.constantFrom("request.decided" as const, "review.approved" as const),
        actor: fc.record({
          type: fc.constantFrom("engine" as const, "person" as const),
          name: text,
          title: fc.option(text),
        }),
        summary: text,
        detail: fc.option(text),
        requestId: fc.option(text),
        vendorId: fc.option(text),
        agentId: fc.option(text),
        decision: fc.constantFrom("APPROVE" as const, "REVIEW" as const, null),
        confidence: fc.option(fc.nat(100)),
        usdCents: fc.option(fc.nat()),
      }),
      { minLength: 1, maxLength: 6 },
    );
    const fields = [
      "seq", "at", "kind", "actor", "summary", "detail", "requestId", "vendorId", "agentId", "decision", "confidence",
      "usdCents", "prevHash", "hash",
    ] as const;
    await fc.assert(
      fc.property(
        drafts,
        fc.nat(),
        fc.constantFrom(...fields),
        fc.constantFrom("type", "name", "title"),
        (items, pick, field, part) => {
          const intact = chain(items);
          const index = pick % intact.length;
          const event = intact[index];
          const value: unknown = event[field];
          const changed =
            field === "actor"
              ? { ...event.actor, [part]: `${String(event.actor[part as "name"])}!` }
              : typeof value === "number"
                ? value + 1
                : `${String(value)}!`;
          const forged = intact.map((item, position) =>
            position === index ? { ...item, [field]: changed } : item,
          ) as AuditEvent[];
          expect(verifyChain(intact)).toEqual({ ok: true, checked: intact.length });
          expect(verifyChain(forged)).toMatchObject({ ok: false, brokenAt: index + 1, checked: index });
        },
      ),
      cases(400),
    );
  });
});
