import { isFree, offerSlots, type Commitment } from "@/lib/engine";
import type { ShopId } from "@/lib/types";
import { checkTurn } from "./check-turn";
import { maskNumber, optOutWord, toE164 } from "./phone-number";
import { proposeTurn } from "./simulated-intake";
import {
  CALL_STATUSES,
  DELIVERY_STATUSES,
  UNDELIVERED_REASONS,
  type CalendarProvider,
  type CallStatus,
  type CommonErrorCode,
  type ConversationProvider,
  type DeliveryStatus,
  type E164,
  type HoldRequest,
  type InboundCall,
  type InboundSms,
  type IntakeRequest,
  type OutboundSms,
  type ProviderResult,
  type Providers,
  type Received,
  type SlotHold,
  type SmsProvider,
  type SmsReceipt,
  type TelephonyProvider,
  type Visit,
  type VisitRequest,
  type WebhookRequest,
} from "./types";

export interface SimulatedOptions {
  /** Stamps receipts and runs out holds. Tests bring their own clock. */
  now?: () => Date;
}

/**
 * All four seams, in memory. Nothing leaves the process, nothing is left running, and every result
 * says that it is simulated. Each call makes a fresh, empty set.
 */
export function createSimulatedProviders({
  now = () => new Date(),
}: SimulatedOptions = {}): Providers {
  return {
    simulated: true,
    telephony: simulatedTelephony(),
    sms: simulatedSms(now),
    conversation: simulatedConversation(),
    calendar: simulatedCalendar(now),
  };
}

/* ------------------------------------------------------------------ */
/* Phone                                                               */
/* ------------------------------------------------------------------ */

function simulatedTelephony(): TelephonyProvider {
  return {
    receive: async (request) => readWebhook(request, readCall),
  };
}

function readCall(fields: Fields): InboundCall | CallStatus | null {
  const header = readHeader(fields);
  const callId = textIn(fields.callId);
  const to = numberIn(fields.to);
  if (!header || !callId || !to) return null;

  const from = numberIn(fields.from);
  const call = { ...header, callId, from, to, likelySpam: fields.likelySpam === true };
  if (fields.type === "inbound_call") return { type: "inbound_call", ...call };

  const status = oneOf(CALL_STATUSES, fields.status);
  if (fields.type !== "call_status" || !status) return null;
  const ringSec = secondsIn(fields.ringSec);
  return { type: "call_status", ...call, status, ringSec, talkSec: secondsIn(fields.talkSec) };
}

/* ------------------------------------------------------------------ */
/* Texts                                                               */
/* ------------------------------------------------------------------ */

function simulatedSms(now: () => Date): SmsProvider {
  const nextId = numbered("sim-sms");
  /** The last word on each shop line and caller. An old STOP delivered late changes nothing. */
  const consent = new Map<string, { optedOut: boolean; at: number }>();
  const pairKey = (line: E164, caller: E164) => `${line} ${caller}`;
  const note = (key: string, optedOut: boolean, at: number) => {
    if (at >= (consent.get(key)?.at ?? -Infinity)) consent.set(key, { optedOut, at });
  };

  return {
    send: oncePerKey(
      (sms: OutboundSms) => sms.idempotencyKey,
      ({ from, to, body }): ProviderResult<SmsReceipt, "opted_out"> => {
        if (body.trim() === "") return failed("invalid_request", "A text needs words.");
        if (consent.get(pairKey(from, to))?.optedOut) {
          return failed("opted_out", `${maskNumber(to)} has opted out of ${maskNumber(from)}.`);
        }
        const acceptedAt = now().toISOString();
        return done({ messageId: nextId(), acceptedAt, segments: countSegments(body) });
      },
    ),
    receive: async (request) => {
      const received = readWebhook(request, readText);
      for (const event of received.ok ? received.value.events : []) {
        if (event.type !== "inbound_sms" || !event.keyword || event.keyword === "help") continue;
        note(pairKey(event.to, event.from), event.keyword === "stop", Date.parse(event.at));
      }
      return received;
    },
    optOut: async ({ line, caller }) => {
      note(pairKey(line, caller), true, now().getTime());
      return done(null);
    },
  };
}

function readText(fields: Fields): InboundSms | DeliveryStatus | null {
  const header = readHeader(fields);
  const messageId = textIn(fields.messageId);
  if (!header || !messageId) return null;

  if (fields.type === "delivery_status") {
    const status = oneOf(DELIVERY_STATUSES, fields.status);
    if (!status) return null;
    const reason =
      status === "undelivered" ? (oneOf(UNDELIVERED_REASONS, fields.reason) ?? "unknown") : null;
    return { type: "delivery_status", ...header, messageId, status, reason };
  }

  const from = numberIn(fields.from);
  const to = numberIn(fields.to);
  if (fields.type !== "inbound_sms" || !from || !to || typeof fields.body !== "string") return null;
  const { body } = fields;
  const media = (Array.isArray(fields.media) ? fields.media : [])
    .filter(isFields)
    .map((file) => ({ url: textIn(file.url), contentType: textIn(file.contentType) }))
    .filter((file) => file.url !== "");
  return {
    type: "inbound_sms",
    ...header,
    messageId,
    from,
    to,
    body,
    media,
    keyword: optOutWord(body),
  };
}

/** What a plain text may be made of. One curly quote outside it and less than half as much fits. */
const PLAIN =
  /^[\w \r\n@£$¥èéùìòÇØøÅåΔΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\[\]~|€]*$/;
const TAKES_TWO = /[\^{}\\[\]~|€]/g;

function countSegments(body: string): number {
  const plain = PLAIN.test(body);
  const length = body.length + (plain ? (body.match(TAKES_TWO)?.length ?? 0) : 0);
  const [alone, joined] = plain ? [160, 153] : [70, 67];
  return length <= alone ? 1 : Math.ceil(length / joined);
}

/* ------------------------------------------------------------------ */
/* Conversation                                                        */
/* ------------------------------------------------------------------ */

function simulatedConversation(): ConversationProvider {
  return {
    nextTurn: oncePerKey(
      (request: IntakeRequest) => request.turnId,
      (request) => {
        const turn = proposeTurn(request);
        const problem = checkTurn(request, turn);
        return problem === null ? done(turn) : failed("unusable_turn", problem);
      },
    ),
  };
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

function simulatedCalendar(now: () => Date): CalendarProvider {
  const nextHoldId = numbered("sim-hold");
  const nextVisitId = numbered("sim-visit");
  const holds = new Map<string, SlotHold>();
  const visits = new Map<string, Visit & { phone: E164 }>();

  /** Holds run out by being looked at, so no timer has to stay behind. */
  const liveHolds = () => {
    for (const [id, { expiresAt }] of holds) {
      if (Date.parse(expiresAt) <= now().getTime()) holds.delete(id);
    }
    return holds;
  };
  /** What keeps the crew busy, apart from the visit that is about to move. */
  const commitments = (shopId: ShopId, moving: string | null): Commitment[] => [
    ...[...visits.values()]
      .filter((visit) => visit.shopId === shopId && visit.visitId !== moving)
      .map(asCommitment),
    ...[...liveHolds().values()]
      .filter((hold) => hold.shopId === shopId)
      .flatMap((hold) => hold.slots.map(asCommitment)),
  ];

  return {
    findSlots: async ({ shop, hours, replaces, ...search }) => {
      const jobs = commitments(shop.id, replaces);
      const offers = offerSlots({ shop, settings: { hours }, jobs, ...search });
      return done(
        offers.flatMap(({ slot, tech }) =>
          tech
            ? [{ id: `${tech.id}@${slot.start}`, slot, tech: { id: tech.id, name: tech.name } }]
            : [],
        ),
      );
    },
    hold: oncePerKey(
      (request: HoldRequest) => request.idempotencyKey,
      ({ shopId, slots, minutes, replaces }): ProviderResult<SlotHold, "slot_taken"> => {
        const busy = commitments(shopId, replaces);
        const gone = slots.find(({ tech, slot }) => !isFree(tech.id, slot, busy));
        if (gone) return failed("slot_taken", `${gone.tech.name} is taken at ${gone.slot.start}.`);
        const expiresAt = new Date(now().getTime() + minutes * 60_000).toISOString();
        const hold = { holdId: nextHoldId(), shopId, slots, expiresAt };
        holds.set(hold.holdId, hold);
        return done(hold);
      },
    ),
    book: oncePerKey(
      (request: VisitRequest) => request.idempotencyKey,
      ({ holdId, slotId, phone, replaces }): ProviderResult<Visit, "hold_expired"> => {
        const hold = liveHolds().get(holdId);
        if (!hold) return failed("hold_expired", "The hold ran out. Look for new times.");
        const picked = hold.slots.find((slot) => slot.id === slotId);
        if (!picked) return failed("invalid_request", `${slotId} is not part of this hold.`);
        if (replaces !== null && visits.get(replaces)?.shopId !== hold.shopId) {
          return failed("invalid_request", `There is no visit ${replaces} to move.`);
        }
        holds.delete(holdId);
        if (replaces !== null) visits.delete(replaces);
        const { slot, tech } = picked;
        const visit: Visit = { visitId: nextVisitId(), shopId: hold.shopId, slot, tech };
        keep(visits, visit.visitId, { ...visit, phone });
        return done(visit);
      },
    ),
    release: async (holdId) => {
      holds.delete(holdId);
      return done(null);
    },
    nextVisit: async ({ shopId, phone, after }) => {
      const [next] = [...visits.values()]
        .filter((visit) => visit.shopId === shopId && visit.phone === phone)
        .filter((visit) => visit.slot.start >= after)
        .sort((a, b) => a.slot.start.localeCompare(b.slot.start));
      if (!next) return done(null);
      const { visitId, slot, tech } = next;
      return done({ visitId, shopId, slot, tech });
    },
  };
}

const asCommitment = ({ slot, tech }: Pick<Visit, "slot" | "tech">): Commitment => ({
  status: "booked",
  techId: tech.id,
  slot,
});

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

function done<Value>(value: Value): ProviderResult<Value> {
  return { ok: true, value, simulated: true };
}

/** In memory nothing is ever busy or down, so trying again never helps. */
function failed(code: CommonErrorCode, message: string): ProviderResult<never>;
function failed<Code extends string>(code: Code, message: string): ProviderResult<never, Code>;
function failed(code: string, message: string): ProviderResult<never, string> {
  const error = { code, message, retryable: false, retryAfterSec: null };
  return { ok: false, error, simulated: true };
}

/**
 * Does the work once per idempotency key. Asking again gets the first answer back, and the same key on
 * a different request is a mistake worth hearing about. Refusals are not remembered: somebody who opts
 * back in can still get the text.
 */
function oncePerKey<Request, Value, Code extends string>(
  keyOf: (request: Request) => string,
  work: (request: Request) => ProviderResult<Value, Code>,
): (request: Request) => Promise<ProviderResult<Value, Code>> {
  const answered = new Map<string, { asked: string; result: ProviderResult<Value, Code> }>();
  return async (request) => {
    const key = keyOf(request);
    const asked = fingerprint(request);
    const before = answered.get(key);
    if (before) {
      return before.asked === asked
        ? before.result
        : failed("key_reused", `"${key}" was used for a different request.`);
    }
    const result = work(request);
    if (result.ok) keep(answered, key, { asked, result });
    return result;
  };
}

/** Two requests that say the same thing read the same, whatever order their fields are in. */
function fingerprint(request: unknown): string {
  return JSON.stringify(request, (_, value: unknown) =>
    isFields(value) ? Object.fromEntries(Object.entries(value).sort()) : value,
  );
}

const MOST_KEPT = 1000;

/** Forgets the oldest entry once there are a thousand, so a server left running never fills up. */
function keep<Value>(entries: Map<string, Value>, key: string, value: Value): void {
  entries.set(key, value);
  const [oldest] = entries.keys();
  if (entries.size > MOST_KEPT && oldest !== undefined) entries.delete(oldest);
}

/** "sim-sms-1", "sim-sms-2". Nobody can mistake one for a real reference. */
function numbered(prefix: string): () => string {
  let last = 0;
  return () => `${prefix}-${(last += 1)}`;
}

/* ------------------------------------------------------------------ */
/* Webhooks                                                            */
/* ------------------------------------------------------------------ */

type Fields = Readonly<Record<string, unknown>>;

/**
 * There is no provider to imitate, so a simulated webhook is one event in RingBack's own words, as
 * JSON. It carries no signature, because there is nobody to vouch for.
 */
function readWebhook<Event>(
  { body }: WebhookRequest,
  read: (fields: Fields) => Event | null,
): ProviderResult<Received<Event>> {
  const fields = parseJson(body);
  const event = isFields(fields) ? read(fields) : null;
  if (!event) return failed("invalid_request", "This is not an event RingBack knows.");
  return done({ events: [event], reply: { status: 200, contentType: "text/plain", body: "" } });
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readHeader({ eventId, at }: Fields): { eventId: string; at: string } | null {
  if (typeof eventId !== "string" || typeof at !== "string") return null;
  return eventId !== "" && !Number.isNaN(Date.parse(at)) ? { eventId, at } : null;
}

const textIn = (value: unknown) => (typeof value === "string" ? value : "");
const numberIn = (value: unknown) => toE164(textIn(value));
const secondsIn = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
const oneOf = <Option extends string>(options: readonly Option[], value: unknown) =>
  options.find((option) => option === value) ?? null;
