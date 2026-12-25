import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  toE164,
  type E164,
  type HoldRequest,
  type IntakeRequest,
  type OpenSlot,
  type ProviderResult,
  type VisitRequest,
} from "@/adapters";
import { createSimulatedProviders } from "@/adapters/simulated";
import { DAY, shop, WEEKDAYS } from "../engine/fixtures";

const LINE = toE164("416-555-0100") as E164;
const CALLER = toE164("416-555-0127") as E164;
const NEIGHBOUR = toE164("647-555-0158") as E164;

/** 7:42:10 PM in Toronto on the Wednesday the fixtures are set on. */
const START = Date.parse("2026-12-24T00:42:10Z");
let clock = START;
const fresh = () => createSimulatedProviders({ now: () => new Date(clock) });

const webhook = (event: unknown) => ({
  url: "https://ringback.example/hooks",
  headers: {},
  body: typeof event === "string" ? event : JSON.stringify(event),
});

/** The value of a result that has to have worked. */
function value<Value>(result: ProviderResult<Value, string>): Value {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.value;
}
const code = (result: ProviderResult<unknown, string>) => (result.ok ? null : result.error.code);

beforeEach(() => {
  clock = START;
  vi.useFakeTimers();
  vi.stubGlobal("fetch", () => {
    throw new Error("A simulated provider reached for the network.");
  });
});

afterEach(() => {
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("phone", () => {
  const ended = {
    type: "call_status",
    eventId: "call-1:no_answer",
    at: "2026-12-24T00:42:10Z",
    callId: "call-1",
    from: "+14165550127",
    to: "+14165550100",
    likelySpam: false,
    status: "no_answer",
    ringSec: 24,
    talkSec: 0,
  };

  it("reads a call that rang out, and says what to answer the webhook with", async () => {
    const result = await fresh().telephony.receive(webhook(ended));
    expect(result.simulated).toBe(true);
    const { events, reply } = value(result);
    expect(events).toEqual([ended]);
    expect(new Response(reply.body, { status: reply.status }).ok).toBe(true);
  });

  it("gives the same event the same id every time it is delivered", async () => {
    const { telephony } = fresh();
    const [once, again] = [
      value(await telephony.receive(webhook(ended))),
      value(await telephony.receive(webhook(ended))),
    ];
    expect(again.events[0]?.eventId).toBe(once.events[0]?.eventId);
  });

  it("reads a call from a hidden number, with nobody to text back", async () => {
    const ringing = { ...ended, type: "inbound_call", from: "anonymous" };
    const [event] = value(await fresh().telephony.receive(webhook(ringing))).events;
    expect(event).toMatchObject({ type: "inbound_call", from: null });
    expect(event).not.toHaveProperty("status");
  });

  it.each([
    ["not JSON", "RingBack"],
    ["a bare null", "null"],
    ["a list", "[]"],
    ["an unknown type", { ...ended, type: "fax" }],
    ["an unknown status", { ...ended, status: "exploded" }],
    ["no id to tell repeats by", { ...ended, eventId: "" }],
    ["a time that is not one", { ...ended, at: "last night" }],
    ["a line nobody could dial", { ...ended, to: "Northline" }],
  ])("refuses %s without throwing", async (_, body) => {
    const result = await fresh().telephony.receive(webhook(body));
    expect(result.simulated).toBe(true);
    expect(code(result)).toBe("invalid_request");
  });
});

describe("texts", () => {
  const greeting = {
    idempotencyKey: "NL-C2042:greeting",
    from: LINE,
    to: CALLER,
    body: "Northline here. Reply STOP to opt out.",
  };
  const inbound = (body: string, minute = 0) => ({
    type: "inbound_sms",
    eventId: `sms-${body}-${minute}`,
    at: new Date(START + minute * 60_000).toISOString(),
    messageId: `in-${minute}`,
    from: CALLER,
    to: LINE,
    body,
  });

  it("hands back a receipt nobody could mistake for a real one", async () => {
    const result = await fresh().sms.send(greeting);
    expect(result).toEqual({
      ok: true,
      simulated: true,
      value: { messageId: "sim-sms-1", acceptedAt: "2026-12-24T00:42:10.000Z", segments: 1 },
    });
  });

  it("sends once however often it is asked", async () => {
    const { sms } = fresh();
    const first = await sms.send(greeting);
    clock += 5000;
    const { body, to, from, idempotencyKey } = greeting;
    expect(await sms.send({ body, to, from, idempotencyKey })).toEqual(first);
    const next = value(await sms.send({ ...greeting, idempotencyKey: "NL-C2042:1" }));
    expect(next.messageId).toBe("sim-sms-2");
  });

  it("notices a key used for a different text", async () => {
    const { sms } = fresh();
    await sms.send(greeting);
    expect(code(await sms.send({ ...greeting, body: "Something else" }))).toBe("key_reused");
    expect(code(await sms.send({ ...greeting, to: NEIGHBOUR }))).toBe("key_reused");
  });

  it("refuses an empty text", async () => {
    expect(code(await fresh().sms.send({ ...greeting, body: " \n" }))).toBe("invalid_request");
  });

  it("goes quiet after STOP and starts again after START", async () => {
    const { sms } = fresh();
    const stopped = value(await sms.receive(webhook(inbound("Stop.", 1))));
    expect(stopped.events).toMatchObject([{ body: "Stop.", keyword: "stop" }]);

    const refused = await sms.send(greeting);
    expect(refused).toMatchObject({ ok: false, error: { code: "opted_out", retryable: false } });
    expect(JSON.stringify(refused)).not.toContain("5550127");

    // Only this caller, and only this shop's line.
    expect((await sms.send({ ...greeting, idempotencyKey: "other", to: NEIGHBOUR })).ok).toBe(true);
    expect((await sms.send({ ...greeting, idempotencyKey: "line", from: NEIGHBOUR })).ok).toBe(
      true,
    );

    await sms.receive(webhook(inbound("START", 2)));
    expect((await sms.send(greeting)).ok).toBe(true);
  });

  it("is not fooled by a STOP that is delivered late or twice", async () => {
    const { sms } = fresh();
    await sms.receive(webhook(inbound("STOP", 1)));
    await sms.receive(webhook(inbound("START", 2)));
    await sms.receive(webhook(inbound("STOP", 1)));
    expect((await sms.send(greeting)).ok).toBe(true);
  });

  it("takes an opt-out in the caller’s own words", async () => {
    const { sms } = fresh();
    expect(value(await sms.optOut({ line: LINE, caller: CALLER }))).toBeNull();
    expect(code(await sms.send(greeting))).toBe("opted_out");
  });

  it("still passes on a cry for help", async () => {
    const { sms } = fresh();
    const { events } = value(await sms.receive(webhook(inbound("HELP"))));
    expect(events).toMatchObject([{ keyword: "help" }]);
    expect((await sms.send(greeting)).ok).toBe(true);
  });

  it("reads photos and delivery news", async () => {
    const { sms } = fresh();
    const photo = { url: "https://media.example/1.jpg", contentType: "image/jpeg" };
    const withPhoto = { ...inbound("this is it"), media: [photo, "junk", { url: 7 }] };
    expect(value(await sms.receive(webhook(withPhoto))).events).toMatchObject([{ media: [photo] }]);

    const news = { type: "delivery_status", eventId: "e1", at: "2026-12-24T00:42:20Z" };
    const landline = { ...news, messageId: "m1", status: "undelivered", reason: "cannot_receive" };
    expect(value(await sms.receive(webhook(landline))).events).toEqual([landline]);
    const vague = { ...news, messageId: "m1", status: "undelivered" };
    expect(value(await sms.receive(webhook(vague))).events).toMatchObject([{ reason: "unknown" }]);
    const fine = { ...news, messageId: "m1", status: "delivered", reason: "filtered" };
    expect(value(await sms.receive(webhook(fine))).events).toMatchObject([{ reason: null }]);
  });

  it.each([
    ["no body", { ...inbound("x"), body: undefined }],
    ["no sender", { ...inbound("x"), from: "unknown" }],
    ["no message id", { ...inbound("x"), messageId: "" }],
    ["an unknown delivery status", { ...inbound("x"), type: "delivery_status", status: "lost" }],
  ])("refuses a webhook with %s", async (_, event) => {
    expect(code(await fresh().sms.receive(webhook(event)))).toBe("invalid_request");
  });

  it.each([
    ["one plain segment", "a".repeat(160), 1],
    ["a second plain one", "a".repeat(161), 2],
    ["three plain ones", "a".repeat(307), 3],
    ["one segment with a curly quote", `${"a".repeat(69)}’`, 1],
    ["two with a curly quote", `${"a".repeat(70)}’`, 2],
    ["brackets, which take two places", "[".repeat(81), 2],
  ])("counts %s", async (_, body, segments) => {
    expect(value(await fresh().sms.send({ ...greeting, body })).segments).toBe(segments);
  });
});

describe("calendar", () => {
  const emergency = {
    shop,
    opening: { hours: WEEKDAYS, holidays: null },
    urgency: "emergency",
    issueId: "burst_pipe",
    calledAt: `${DAY}T19:42:10`,
    replaces: null,
  } as const;
  const hold = (slots: readonly OpenSlot[], key = "NL-C2042:hold"): HoldRequest => ({
    idempotencyKey: key,
    shopId: shop.id,
    slots,
    minutes: 15,
    replaces: null,
  });
  const visit = (holdId: string, slotId: string, over: Partial<VisitRequest> = {}) => ({
    idempotencyKey: `${holdId}:book`,
    holdId,
    slotId,
    customer: "Priya",
    phone: CALLER,
    address: "42 Fairholt Cres",
    issueId: "burst_pipe",
    note: "Main is closed.",
    replaces: null,
    ...over,
  });
  const starts = (slots: readonly OpenSlot[]) =>
    slots.map(({ slot, tech }) => `${tech.name} ${slot.start.slice(11, 16)}`);

  it("offers the times the simulator offers", async () => {
    const slots = value(await fresh().calendar.findSlots(emergency));
    expect(starts(slots)).toEqual(["Marco D. 20:30", "Marco D. 21:15"]);
  });

  it("holds two times for one caller even when one tech would take either", async () => {
    const { calendar } = fresh();
    const held = value(await calendar.hold(hold(value(await calendar.findSlots(emergency)))));
    expect(held).toMatchObject({ holdId: "sim-hold-1", expiresAt: "2026-12-24T00:57:10.000Z" });
    expect(held.slots).toHaveLength(2);
  });

  it("offers the next caller somebody else while a hold stands", async () => {
    const { calendar } = fresh();
    const slots = value(await calendar.findSlots(emergency));
    await calendar.hold(hold(slots));
    expect(starts(value(await calendar.findSlots(emergency)))).toEqual([
      "Devon K. 20:30",
      "Devon K. 21:15",
    ]);
    // Two callers who were shown the same times: the second one hears about it now, not at the door.
    expect(code(await calendar.hold(hold(slots, "NL-C2043:hold")))).toBe("slot_taken");
  });

  it("lets a hold run out by itself", async () => {
    const { calendar } = fresh();
    const slots = value(await calendar.findSlots(emergency));
    const held = value(await calendar.hold(hold(slots)));
    clock += 15 * 60_000;
    expect(starts(value(await calendar.findSlots(emergency)))[0]).toBe("Marco D. 20:30");
    expect(code(await calendar.book(visit(held.holdId, slots[0]?.id ?? "")))).toBe("hold_expired");
  });

  it("books one held time once, and lets the other go", async () => {
    const { calendar } = fresh();
    const slots = value(await calendar.findSlots(emergency));
    const held = value(await calendar.hold(hold(slots)));
    const request = visit(held.holdId, slots[1]?.id ?? "");
    const booked = await calendar.book(request);
    expect(value(booked)).toMatchObject({ visitId: "sim-visit-1", tech: { name: "Marco D." } });
    expect(value(booked).slot.start).toBe(`${DAY}T21:15:00`);
    expect(await calendar.book(request)).toEqual(booked);

    // 9:15 plus the visit keeps Marco until 11:15, so 8:30 is no use to anybody else.
    const next = value(await calendar.findSlots(emergency));
    expect(starts(next)).toEqual(["Devon K. 20:30", "Devon K. 21:15"]);
    const routine = { ...emergency, urgency: "routine" } as const;
    expect(value(await calendar.findSlots(routine))).toHaveLength(2);
  });

  it("frees the times again when a hold is released, as often as it likes", async () => {
    const { calendar } = fresh();
    const held = value(await calendar.hold(hold(value(await calendar.findSlots(emergency)))));
    expect((await calendar.release(held.holdId)).ok).toBe(true);
    expect((await calendar.release(held.holdId)).ok).toBe(true);
    expect(starts(value(await calendar.findSlots(emergency)))[0]).toBe("Marco D. 20:30");
  });

  it("finds a caller’s visit and moves it in one step", async () => {
    const { calendar } = fresh();
    const mine = { shopId: shop.id, phone: CALLER, after: `${DAY}T19:42:10` };
    expect(value(await calendar.nextVisit(mine))).toBeNull();

    const first = value(await calendar.findSlots(emergency));
    const held = value(await calendar.hold(hold(first)));
    const booked = value(await calendar.book(visit(held.holdId, first[0]?.id ?? "")));
    expect(value(await calendar.nextVisit(mine))).toEqual(booked);
    expect(value(await calendar.nextVisit({ ...mine, phone: NEIGHBOUR }))).toBeNull();
    expect(value(await calendar.nextVisit({ ...mine, after: `${DAY}T23:00:00` }))).toBeNull();

    const later = value(await calendar.findSlots({ ...emergency, urgency: "routine" }));
    const moving = value(await calendar.hold(hold(later, "NL-C2050:hold")));
    const change = visit(moving.holdId, later[0]?.id ?? "", { replaces: booked.visitId });
    const moved = value(await calendar.book(change));
    expect(value(await calendar.nextVisit(mine))).toEqual(moved);
    expect(starts(value(await calendar.findSlots(emergency)))[0]).toBe("Marco D. 20:30");
  });

  it("can move a visit by less than its own length", async () => {
    const { calendar } = fresh();
    const alone = { ...shop, techs: shop.techs.filter((tech) => tech.id === "nl-marco") };
    const search = { ...emergency, shop: alone };
    const slots = value(await calendar.findSlots(search));
    const held = value(await calendar.hold(hold(slots)));
    const booked = value(await calendar.book(visit(held.holdId, slots[0]?.id ?? "")));

    // Marco is the whole crew here, and a visit at 8:30 takes until 10:30.
    expect(starts(value(await calendar.findSlots(search)))[0]).toBe("Marco D. 22:30");
    expect(code(await calendar.hold(hold(slots, "somebody else")))).toBe("slot_taken");

    const replaces = booked.visitId;
    const free = value(await calendar.findSlots({ ...search, replaces }));
    expect(starts(free)).toEqual(["Marco D. 20:30", "Marco D. 21:15"]);
    const moving = value(await calendar.hold({ ...hold(free, "NL-C2050:hold"), replaces }));
    const later = visit(moving.holdId, free[1]?.id ?? "", { replaces });
    expect(value(await calendar.book(later)).slot.start).toBe(`${DAY}T21:15:00`);
  });

  it("refuses to book what it never held or move what does not exist", async () => {
    const { calendar } = fresh();
    const slots = value(await calendar.findSlots(emergency));
    const { holdId } = value(await calendar.hold(hold(slots)));
    expect(code(await calendar.book(visit(holdId, "nl-owen@noon")))).toBe("invalid_request");
    const ghost = visit(holdId, slots[0]?.id ?? "", { replaces: "sim-visit-99" });
    expect(code(await calendar.book(ghost))).toBe("invalid_request");
    // Neither mistake cost the caller the hold.
    expect((await calendar.book(visit(holdId, slots[0]?.id ?? ""))).ok).toBe(true);
  });
});

describe("conversation", () => {
  const questions = [
    { id: "shutoff", text: "Did the water stop?" },
    { id: "address", text: "What’s the address?" },
  ];
  const slots = [
    { id: "a", label: "8:30 PM tonight" },
    { id: "b", label: "9:15 PM tonight" },
  ];
  const answered = { shutoff: "Yes", address: "42 Fairholt Cres" };

  let turns = 0;
  function ask(heard: string, over: Partial<IntakeRequest> = {}, before = "What’s going on?") {
    turns += 1;
    return fresh().conversation.nextTurn({
      turnId: `turn-${turns}`,
      shop: { name: shop.name, trade: shop.trade },
      ownerName: "Dave",
      thread: [
        { from: "ringback", text: before },
        { from: "caller", text: heard },
      ],
      known: { firstName: null, issueId: null, area: null, answers: {} },
      questions,
      issues: [
        { id: "leaking_fixture", label: "Leaking fixture" },
        { id: "burst_pipe", label: "Burst pipe" },
      ],
      slots: [],
      priceRange: "$550 to $750",
      ...over,
    });
  }
  const known = (answers: Record<string, string>) => ({
    known: { firstName: null, issueId: null, area: null, answers },
  });

  it("works out the job and asks the first question", async () => {
    const result = await ask("Hi this is Priya, a pipe burst under my sink");
    expect(result.simulated).toBe(true);
    expect(value(result)).toEqual({
      learned: { firstName: "Priya", issueId: "burst_pipe" },
      urgency: null,
      move: { do: "say", text: "Did the water stop?" },
    });
  });

  it("files the answer to the question it asked and moves on", async () => {
    const turn = value(await ask("ok its off now", {}, "Good. Did the water stop?"));
    expect(turn.learned.answers).toEqual({ shutoff: "Ok its off now" });
    expect(turn.move).toEqual({ do: "say", text: "What’s the address?" });

    const place = value(
      await ask("42 fairholt cres, east york", known({ shutoff: "Yes" }), "What’s the address?"),
    );
    expect(place.learned).toEqual({
      answers: { address: "42 fairholt cres, east york" },
      area: "east york",
    });
    expect(place.move).toEqual({ do: "find_slots" });
  });

  it("offers the times it is given, and only books one of those", async () => {
    const offer = value(await ask("yes", { ...known(answered), slots }));
    expect(offer.move).toEqual({
      do: "say",
      text: "I can have someone there at 8:30 PM or 9:15 PM tonight. Which works?",
    });
    const text = offer.move.do === "say" ? offer.move.text : "";
    const pick = async (heard: string) =>
      value(await ask(heard, { ...known(answered), slots }, text)).move;

    expect(await pick("8:30 please")).toEqual({ do: "book", slotId: "a" });
    expect(await pick("915 works")).toEqual({ do: "book", slotId: "b" });
    expect(await pick("the earlier one")).toEqual({ do: "book", slotId: "a" });
    expect(await pick("later is better")).toEqual({ do: "book", slotId: "b" });
    // Nobody works at 7, so it asks again instead of agreeing.
    expect(await pick("can you do 7")).toMatchObject({ do: "say" });
    expect(await pick("hmm")).toMatchObject({ do: "say" });
  });

  it.each([
    ["please stop texting me", { do: "close", result: "opted_out", text: null }],
    ["STOP", { do: "close", result: "opted_out", text: null }],
    ["sorry wrong number", { do: "close", result: "wrong_number" }],
    ["is this a robot", { do: "hand_over", trigger: "asks_for_person" }],
    ["can I talk to someone", { do: "hand_over", trigger: "asks_for_person" }],
    ["third time this month, ridiculous", { do: "hand_over", trigger: "angry_caller" }],
    ["how much for a burst pipe", { do: "quote" }],
  ])("%j is not a job to book", async (heard, move) => {
    expect(value(await ask(heard)).move).toMatchObject(move);
  });

  it.each([
    "I don't text much but the sink is leaking",
    "ill talk to the landlord and let you know, the sink leaks",
    "how do i stop the water",
    "my robotic mower cut the hose",
  ])("%j is still a job", async (heard) => {
    expect(value(await ask(heard)).move).toEqual({ do: "say", text: "Did the water stop?" });
  });

  it("does not file an answer under a question that has no words", async () => {
    const blank = [{ id: "blank", text: "" }, ...questions];
    const turn = value(await ask("yes", { questions: blank, slots }, "Did the water stop?"));
    expect(turn.learned.answers).toEqual({ shutoff: "Yes" });
  });

  it("does not price a job nobody has priced", async () => {
    const { move } = value(await ask("how much", { priceRange: null }));
    expect(move).toEqual({ do: "say", text: "Did the water stop?" });
  });

  it("can hear a hurry the keywords missed", async () => {
    expect(value(await ask("need this done today")).urgency).toBe("same_day");
    expect(value(await ask("can someone come out tonight")).urgency).toBe("same_day");
    expect(value(await ask("the tap started dripping today")).urgency).toBeNull();
  });

  it("answers the same turn the same way, and notices a reused id", async () => {
    const { conversation } = fresh();
    const request: IntakeRequest = {
      turnId: "same",
      shop: { name: shop.name, trade: shop.trade },
      ownerName: "Dave",
      thread: [{ from: "caller", text: "pipe burst" }],
      known: { firstName: null, issueId: null, area: null, answers: {} },
      questions,
      issues: [],
      slots: [],
      priceRange: null,
    };
    const first = await conversation.nextTurn(request);
    expect(await conversation.nextTurn(request)).toEqual(first);
    expect(code(await conversation.nextTurn({ ...request, ownerName: "Gord" }))).toBe("key_reused");
  });

  it("checks itself: an owner’s question with a blank in it never goes out", async () => {
    const broken = [{ id: "address", text: "What’s the address, {name}?" }];
    const result = await ask("hi", { questions: broken });
    expect(result).toMatchObject({ ok: false, simulated: true, error: { code: "unusable_turn" } });
  });

  it("does not trip over a question id that JavaScript also uses", async () => {
    const odd = [{ id: "constructor", text: "Who built the house?" }];
    const { move } = value(await ask("hi", { questions: odd }));
    expect(move).toEqual({ do: "say", text: "Who built the house?" });
  });
});
