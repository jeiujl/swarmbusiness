import { describe, expect, it } from "vitest";
import { seedFor } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { nextJobId } from "@/lib/engine";
import { summarize } from "@/lib/metrics";
import { resolveActivity, UNKNOWN_CUSTOMER } from "@/lib/resolve";
import { canOpenTicket, ticketFor, withTickets } from "@/lib/tickets";
import type { Job, JobPatch, ResolvedCall, Shop } from "@/lib/types";

const TODAY = "2026-12-24";
const NOW = `${TODAY}T19:42:00`;

function deskOf(shop: Shop, tickets: readonly Job[] = [], patches: Record<string, JobPatch> = {}) {
  const seed = seedFor(shop, TODAY);
  const { calls, jobs } = withTickets(seed.calls, tickets);
  return resolveActivity({
    shop,
    settings: defaultSettings(shop),
    calls,
    jobs: [...seed.jobs, ...jobs],
    patches,
  });
}

function openAll(shop: Shop): { waiting: ResolvedCall[]; tickets: Job[] } {
  const { calls, jobs } = deskOf(shop);
  const waiting = calls.filter(canOpenTicket);
  const tickets: Job[] = [];
  for (const call of waiting) {
    tickets.push(ticketFor(call, { shop, jobs: [...jobs, ...tickets], now: NOW }));
  }
  return { waiting, tickets };
}

describe.each(SHOPS.map((shop) => [shop.shortName, shop] as const))("%s", (_, shop) => {
  const plain = deskOf(shop);
  const { waiting, tickets } = openAll(shop);

  it("offers a ticket to the callers nobody has got hold of, and to no one else", () => {
    expect(waiting.length).toBeGreaterThan(5);
    for (const call of plain.calls) {
      expect(canOpenTicket(call)).toBe(call.outcome === "no_reply");
    }
    expect(waiting.some((call) => call.textBackSec === null)).toBe(true);
  });

  it("numbers them apart from the jobs RingBack books", () => {
    const ids = tickets.map(({ id }) => id);
    expect(new Set([...ids, ...plain.jobs.map(({ id }) => id)]).size).toBe(
      ids.length + plain.jobs.length,
    );
    for (const id of ids) expect(id).toMatch(new RegExp(`^${shop.code}-\\d{4}$`));
    // The next call that is played still gets the number it always had.
    expect(nextJobId(shop, [...plain.jobs, ...tickets])).toBe(nextJobId(shop, plain.jobs));
  });

  it("moves the log and the board, and none of the month’s figures", () => {
    const { calls, jobs } = deskOf(shop, tickets);
    const [before, after] = [summarize(plain.calls), summarize(calls)];
    expect(jobs).toHaveLength(plain.jobs.length + tickets.length);
    expect(after).toEqual({ ...before, noReply: 0, byPhone: before.noReply });
    for (const { callId, id } of tickets) {
      const call = calls.find((one) => one.id === callId);
      expect(call).toMatchObject({ outcome: "needs_callback", result: "job" });
      expect(call?.job?.id).toBe(id);
      expect(call && canOpenTicket(call)).toBe(false);
    }
  });
});

const northline = SHOPS[0] as Shop;

describe("what somebody finds out on the phone", () => {
  const { tickets } = openAll(northline);
  const ticket = tickets.find(({ customer }) => customer === UNKNOWN_CUSTOMER);
  if (!ticket) throw new Error("Everybody left a name.");

  it("starts from what the call knew, which can be nothing", () => {
    const { calls, jobs } = deskOf(northline, [ticket]);
    const job = jobs.find(({ id }) => id === ticket.id);
    expect(job).toMatchObject({ issueLabel: "Service call", value: 0, status: "needs_callback" });
    const call = calls.find(({ id }) => id === ticket.callId);
    expect(call).toMatchObject({ issueLabel: null, issueId: null });
    expect(call?.caller).toMatchObject({ firstName: null, area: null });
  });

  it("shows on the ticket and in the log", () => {
    const { calls, jobs } = deskOf(northline, [ticket], {
      [ticket.id]: {
        customer: "Marek",
        area: "Leaside",
        address: "14 Wicklow Lane",
        issueId: "sump_pump",
        urgency: "emergency",
      },
    });
    expect(jobs.find(({ id }) => id === ticket.id)).toMatchObject({
      customer: "Marek",
      address: "14 Wicklow Lane",
      issueLabel: "Sump pump failure",
      value: 780,
    });
    expect(calls.find(({ id }) => id === ticket.callId)).toMatchObject({
      issueId: "sump_pump",
      issueLabel: "Sump pump failure",
      urgency: "emergency",
      value: 780,
      caller: { firstName: "Marek", area: "Leaside" },
    });
  });

  it("never replaces the name a caller gave", () => {
    const { calls } = deskOf(northline);
    const named = calls.find((call) => call.job && call.caller.firstName);
    if (!named?.job) throw new Error("Nobody gave a name.");
    const after = deskOf(northline, [], { [named.job.id]: { customer: "Somebody Else" } });
    expect(after.calls.find(({ id }) => id === named.id)?.caller).toBe(named.caller);
  });
});

describe("a ticket whose call is not there", () => {
  it("is left off the board", () => {
    const { calls, jobs } = deskOf(northline);
    const [answered] = calls.filter((call) => call.job);
    const [quiet] = calls.filter(canOpenTicket);
    if (!answered || !quiet) throw new Error("Nothing to test with.");
    const about = { shop: northline, jobs, now: NOW };
    const gone = { ...ticketFor(quiet, about), callId: "NL-C0001" };
    const doubled = { ...ticketFor(quiet, about), callId: answered.id };
    expect(deskOf(northline, [gone, doubled]).jobs).toHaveLength(jobs.length);
  });
});
