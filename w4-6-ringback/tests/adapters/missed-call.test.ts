import { beforeEach, describe, expect, it } from "vitest";
import {
  checkTurn,
  toE164,
  toShopClock,
  type CallStatus,
  type E164,
  type InboundSms,
  type IntakeFacts,
  type IntakeTurn,
  type OpenSlot,
  type ProviderResult,
  type Providers,
  type Visit,
} from "@/adapters";
import { createSimulatedProviders } from "@/adapters/simulated";
import { firstText, servesArea } from "@/lib/engine";
import { matchKeywords } from "@/lib/keywords";
import { formatSlot } from "@/lib/time";
import { URGENCIES, type LocalIso, type ThreadMessage, type Urgency } from "@/lib/types";
import { makeSettings, shop } from "../engine/fixtures";

/**
 * One missed call through all four seams. The desk below is the part a live build adds around them,
 * boiled down, so this is also the place to see how the pieces are meant to fit.
 */

const LINE = toE164("416-555-0100") as E164;
const CALLER = toE164("416-555-0127") as E164;
const ZONE = "America/Toronto";
const settings = makeSettings();

function value<Value>(result: ProviderResult<Value, string>): Value {
  expect(result.simulated).toBe(true);
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.value;
}

class Desk {
  readonly thread: Pick<ThreadMessage, "from" | "text">[] = [];
  readonly alerts: string[] = [];
  outcome: "talking" | "booked" | "declined" | "handed_over" | "closed" = "talking";
  visit: Visit | null = null;
  urgency: Exclude<Urgency, "none"> = "routine";

  private readonly seen = new Set<string>();
  private known: IntakeFacts = { firstName: null, issueId: null, area: null, answers: {} };
  private slots: readonly OpenSlot[] = [];
  private holdId = "";
  private missedAt: LocalIso = "";
  private turns = 0;

  constructor(private readonly providers: Providers) {}

  /** The webhook route: check, answer, then act on anything new. */
  async deliver(event: object): Promise<void> {
    const isCall = "callId" in event;
    const request = {
      url: "https://ringback.example/hooks",
      headers: {},
      body: JSON.stringify(event),
    };
    const received = isCall
      ? await this.providers.telephony.receive(request)
      : await this.providers.sms.receive(request);
    for (const news of value<{ events: ({ eventId: string; type: string } & object)[] }>(received)
      .events) {
      if (this.seen.has(news.eventId)) continue;
      this.seen.add(news.eventId);
      if (news.type === "call_status") await this.missed(news as CallStatus);
      if (news.type === "inbound_sms") await this.heard(news as InboundSms);
    }
  }

  private async missed({ status, likelySpam, from, at }: CallStatus): Promise<void> {
    if (status === "answered" || likelySpam || !from) return;
    this.missedAt = toShopClock(at, ZONE);
    await this.text(firstText(settings.greetings.afterHours, shop, settings, this.missedAt));
  }

  private async heard({ body, keyword }: InboundSms): Promise<void> {
    this.thread.push({ from: "caller", text: body });
    if (keyword === "stop") {
      this.outcome = "closed";
      return;
    }
    await this.think();
  }

  private async think(): Promise<void> {
    this.turns += 1;
    const enabled = settings.intakeQuestions.filter((question) => question.enabled);
    const request = {
      turnId: `call-1:${this.turns}`,
      shop,
      ownerName: settings.escalation.ownerName,
      thread: this.thread,
      known: this.known,
      questions: enabled.map(({ id, text }) => ({ id, text })),
      issues: [{ id: "burst_pipe", label: "Burst pipe" }],
      slots: this.slots.map(({ id, slot }) => ({ id, label: formatSlot(slot, this.missedAt) })),
      priceRange: null,
    };
    const turn = value(await this.providers.conversation.nextTurn(request));
    expect(checkTurn(request, turn)).toBeNull();
    this.known = {
      ...this.known,
      ...turn.learned,
      answers: { ...this.known.answers, ...turn.learned.answers },
    };
    this.grade(turn);
    await this.carryOut(turn);
  }

  /** The keywords decide. The AI may only raise the alarm. */
  private grade(turn: IntakeTurn): void {
    const heard = this.thread.filter((line) => line.from === "caller").map((line) => line.text);
    const hits = matchKeywords(heard.join("\n"), settings.emergencyKeywords);
    const found = hits.some((hit) => !hit.negated) ? "emergency" : "routine";
    const opinions = [this.urgency, found, turn.urgency ?? "routine"] as const;
    const before = this.urgency;
    this.urgency = [...opinions].sort((a, b) => URGENCIES.indexOf(a) - URGENCIES.indexOf(b))[0]!;
    if (this.urgency === "emergency" && before !== "emergency") this.alerts.push("Emergency call.");
  }

  private async carryOut({ move }: IntakeTurn): Promise<void> {
    switch (move.do) {
      case "say":
        return this.text(move.text);
      case "find_slots":
        return this.offer();
      case "book":
        return this.book(move.slotId);
      case "quote":
      case "hand_over":
        this.outcome = "handed_over";
        return this.text(move.text);
      case "close":
        this.outcome = "closed";
        return move.text === null ? undefined : this.text(move.text);
    }
  }

  private async offer(): Promise<void> {
    if (!servesArea(settings.serviceAreas, this.known.area ?? "")) {
      this.outcome = "declined";
      return this.text("That’s outside the area we cover, so please try a plumber nearby.");
    }
    const { calendar } = this.providers;
    const found = await calendar.findSlots({
      shop,
      hours: settings.hours,
      urgency: this.urgency,
      issueId: this.known.issueId,
      calledAt: this.missedAt,
      replaces: null,
    });
    this.slots = value(found);
    const held = await calendar.hold({
      idempotencyKey: `call-1:hold:${this.turns}`,
      shopId: shop.id,
      slots: this.slots,
      minutes: 15,
      replaces: null,
    });
    this.holdId = value(held).holdId;
    return this.think();
  }

  /** "Booked" is said by the desk, and only once the calendar has the visit. */
  private async book(slotId: string): Promise<void> {
    const booked = await this.providers.calendar.book({
      idempotencyKey: "call-1:book",
      holdId: this.holdId,
      slotId,
      customer: this.known.firstName ?? "Caller",
      phone: CALLER,
      address: this.known.answers.address ?? "",
      issueId: this.known.issueId ?? "service_call",
      note: "",
      replaces: null,
    });
    this.visit = value(booked);
    this.outcome = "booked";
    return this.text(`Booked. ${formatSlot(this.visit.slot, this.missedAt)}.`);
  }

  private async text(body: string): Promise<void> {
    const idempotencyKey = `call-1:text:${this.thread.length}`;
    value(await this.providers.sms.send({ idempotencyKey, from: LINE, to: CALLER, body }));
    this.thread.push({ from: "ringback", text: body });
  }
}

const missedCall = {
  type: "call_status",
  eventId: "call-1:no_answer",
  at: "2026-12-24T00:42:10Z",
  callId: "call-1",
  from: CALLER,
  to: LINE,
  likelySpam: false,
  status: "no_answer",
  ringSec: 24,
  talkSec: 0,
};

let sequence = 0;
const reply = (body: string) => {
  sequence += 1;
  const at = new Date(Date.parse(missedCall.at) + sequence * 20_000).toISOString();
  const ids = { eventId: `in-${sequence}`, messageId: `in-${sequence}` };
  return { type: "inbound_sms", ...ids, at, from: CALLER, to: LINE, body };
};

const clock = () => new Date(missedCall.at);
let providers: Providers;
let desk: Desk;
beforeEach(() => {
  sequence = 0;
  providers = createSimulatedProviders({ now: clock });
  desk = new Desk(providers);
});

const last = () => desk.thread.at(-1)?.text;

describe("a missed call, through the seams", () => {
  it("ends as a visit on the calendar", async () => {
    await desk.deliver(missedCall);
    expect(last()).toMatch(/^Northline Plumbing & Drain here, .*8:00 AM tomorrow.*STOP/);

    await desk.deliver(reply("this is Priya, pipe burst under my kitchen sink!!"));
    expect(desk.alerts).toEqual(["Emergency call."]);
    expect(last()).toBe("Did the water stop?");
    await desk.deliver(reply("ok its off now"));
    expect(last()).toBe("Can you text me a photo?");
    await desk.deliver(reply("hang on"));
    expect(last()).toBe("What’s the address?");
    await desk.deliver(reply("42 fairholt cres, east york"));
    expect(last()).toBe("Will someone be home?");
    await desk.deliver(reply("yes all night"));
    expect(last()).toBe("I can have someone there at 8:30 PM or 9:15 PM tonight. Which works?");
    await desk.deliver(reply("8:30 please"));

    expect(last()).toBe("Booked. 8:30 PM tonight.");
    expect(desk.outcome).toBe("booked");
    expect(desk.visit).toMatchObject({
      tech: { name: "Marco D." },
      slot: { start: "2026-12-23T20:30:00", windowMin: 30 },
    });
    expect(desk.alerts).toHaveLength(1);
    const mine = { shopId: shop.id, phone: CALLER, after: "2026-12-23T19:42:10" };
    expect(value(await providers.calendar.nextVisit(mine))).toEqual(desk.visit);
  });

  it("texts once when the same webhook is delivered three times", async () => {
    for (let delivery = 0; delivery < 3; delivery += 1) await desk.deliver(missedCall);
    expect(desk.thread).toHaveLength(1);

    const message = reply("pipe burst");
    await desk.deliver(message);
    await desk.deliver(message);
    expect(desk.thread).toHaveLength(3);
  });

  it("leaves answered calls, robocalls and hidden numbers alone", async () => {
    await desk.deliver({ ...missedCall, status: "answered" });
    await desk.deliver({ ...missedCall, eventId: "spam", likelySpam: true });
    await desk.deliver({ ...missedCall, eventId: "hidden", from: "anonymous" });
    expect(desk.thread).toEqual([]);
  });

  it("stops for good on STOP", async () => {
    await desk.deliver(missedCall);
    await desk.deliver(reply("STOP"));
    expect(desk.outcome).toBe("closed");
    expect(desk.thread).toHaveLength(2);
    const again = { idempotencyKey: "later", from: LINE, to: CALLER, body: "Still there?" };
    expect(await providers.sms.send(again)).toMatchObject({ error: { code: "opted_out" } });
  });

  it("turns a caller from too far away down before the calendar is asked", async () => {
    await desk.deliver(missedCall);
    for (const text of ["burst pipe", "yes", "no", "9 Lakeview Rd, Ajax", "yes"]) {
      await desk.deliver(reply(text));
    }
    expect(desk.outcome).toBe("declined");
    expect(desk.visit).toBeNull();
  });

  it("hands over to a person when asked", async () => {
    await desk.deliver(missedCall);
    await desk.deliver(reply("can i talk to a real person"));
    expect(desk.outcome).toBe("handed_over");
    expect(last()).toBe("Of course. Dave will call you at this number.");
  });
});
