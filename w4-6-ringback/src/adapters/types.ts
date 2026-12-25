import type {
  ArrivalSlot,
  Issue,
  IntakeQuestion,
  LocalIso,
  OpeningTimes,
  Shop,
  ShopId,
  Tech,
  ThreadMessage,
  Urgency,
} from "@/lib/types";

/**
 * The seams where real providers plug in later. They speak RingBack's language: no provider is named,
 * and nobody's field names or error numbers get past them. What a live implementation has to
 * guarantee is listed under "Adapter seams" in docs/ARCHITECTURE.md.
 *
 * Server only. Whole phone numbers pass through here. The browser gets `maskNumber(number)`.
 */

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

declare const wholeNumber: unique symbol;

/** A whole phone number, "+14165550127". Only `toE164` makes one, so nothing unchecked gets dialled. */
export type E164 = string & { readonly [wholeNumber]: true };

/**
 * A moment in UTC, "2026-12-26T00:42:10Z". Providers know nothing of the shop's own clock, so what
 * they report goes through `toShopClock` before it reaches the rest of the app.
 */
export type Instant = string;

type JobUrgency = Exclude<Urgency, "none">;

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

/** What can go wrong with any provider. Each seam adds its own codes. */
export type CommonErrorCode =
  /** It can never work as it stands. Fix it, do not repeat it. */
  | "invalid_request"
  /** Credentials are missing, wrong or expired. */
  | "unauthorized"
  /** This idempotency key has been used for something else. */
  | "key_reused"
  /** Too many requests at once. */
  | "rate_limited"
  /** Down, or no answer in time. It may have gone through all the same, so repeat it with its key. */
  | "unavailable";

export interface ProviderError<Code extends string = never> {
  code: CommonErrorCode | Code;
  /** For the server log. Callers never see it, and it never holds a whole phone number. */
  message: string;
  /** Repeating the same request with the same key may help. */
  retryable: boolean;
  /** How long to wait before that, when the provider says so. */
  retryAfterSec: number | null;
}

/** A value or a typed error. Providers do not throw. */
export type ProviderResult<Value, Code extends string = never> = (
  { ok: true; value: Value } | { ok: false; error: ProviderError<Code> }
) & {
  /** Nothing left this process. Whoever shows the result has to say so. */
  simulated: boolean;
};

/* ------------------------------------------------------------------ */
/* Webhooks                                                            */
/* ------------------------------------------------------------------ */

/** A webhook as it arrived. Signatures cover the raw body, so it must not be parsed on the way here. */
export interface WebhookRequest {
  /** The public address that was called, query string included. */
  url: string;
  /** Names in lower case. */
  headers: Readonly<Record<string, string>>;
  body: string;
}

export interface Received<Event> {
  /** Usually one. None when the provider reports something RingBack has no use for. */
  events: Event[];
  /** What the provider wants to hear back. The route returns it untouched. */
  reply: { status: number; contentType: string; body: string };
}

interface ProviderEvent {
  /**
   * The same for every delivery of the same news. Webhooks come more than once and out of order, so
   * the app keeps this under a unique key and skips what it has already seen.
   */
  eventId: string;
  at: Instant;
}

/* ------------------------------------------------------------------ */
/* Phone                                                               */
/* ------------------------------------------------------------------ */

interface PhoneCall extends ProviderEvent {
  callId: string;
  /** Null when the caller hides their number. There is nobody to text back then. */
  from: E164 | null;
  /** The shop's RingBack number, which is how the app knows whose call it is. */
  to: E164;
  /** The network takes it for a robocall. It is logged as spam and never texted. */
  likelySpam: boolean;
}

/** The phone has started to ring. */
export interface InboundCall extends PhoneCall {
  type: "inbound_call";
}

/** Everything but `answered` and `voicemail` is a missed call. */
export const CALL_STATUSES = [
  "answered",
  "voicemail",
  "no_answer",
  "busy",
  "hung_up",
  "failed",
] as const;

/** How a call ended. Complete in itself, because the ringing may be reported later or not at all. */
export interface CallStatus extends PhoneCall {
  type: "call_status";
  status: (typeof CALL_STATUSES)[number];
  ringSec: number;
  talkSec: number;
}

export interface TelephonyProvider {
  /** Checks the signature on a webhook about a call and puts it in RingBack's words. */
  receive(
    request: WebhookRequest,
  ): Promise<ProviderResult<Received<InboundCall | CallStatus>, "bad_signature">>;
}

/* ------------------------------------------------------------------ */
/* Texts                                                               */
/* ------------------------------------------------------------------ */

export interface OutboundSms {
  /** One per text, decided before the first try: "NL-C2042:greeting". */
  idempotencyKey: string;
  /** The shop's RingBack number. */
  from: E164;
  to: E164;
  body: string;
}

/** The provider has taken the text. Whether it arrives is reported later, in a `DeliveryStatus`. */
export interface SmsReceipt {
  messageId: string;
  acceptedAt: Instant;
  /** What the text costs. One segment holds 160 plain characters, or 70 with a curly quote in it. */
  segments: number;
}

export interface InboundSms extends ProviderEvent {
  type: "inbound_sms";
  messageId: string;
  from: E164;
  to: E164;
  body: string;
  /** Photos. The links expire or need credentials, so the app keeps its own copy. */
  media: { url: string; contentType: string }[];
  /**
   * Set when the text is nothing but a word carriers act on, see `optOutWord`. After "stop" the
   * conversation is over. "help" still needs an answer: people with a wet floor type it too.
   */
  keyword: OptOutKeyword | null;
}

export type OptOutKeyword = "stop" | "start" | "help";

export const DELIVERY_STATUSES = ["sent", "delivered", "undelivered"] as const;
export const UNDELIVERED_REASONS = ["opted_out", "cannot_receive", "filtered", "unknown"] as const;

/** News about a text that went out earlier. "sent" can arrive after "delivered" and then means nothing. */
export interface DeliveryStatus extends ProviderEvent {
  type: "delivery_status";
  messageId: string;
  status: (typeof DELIVERY_STATUSES)[number];
  /** A landline is `cannot_receive`. That caller needs a phone call from the shop. */
  reason: (typeof UNDELIVERED_REASONS)[number] | null;
}

export interface SmsProvider {
  /**
   * Hands over one text, to one number. Repeating a key returns the first receipt and texts nobody. A
   * number that has opted out of this line is refused here, whatever the rest of the app believes.
   */
  send(sms: OutboundSms): Promise<ProviderResult<SmsReceipt, "opted_out" | "cannot_receive">>;
  /** Checks the signature on a webhook about a text. A STOP or START takes effect before this returns. */
  receive(
    request: WebhookRequest,
  ): Promise<ProviderResult<Received<InboundSms | DeliveryStatus>, "bad_signature">>;
  /** For a caller who opts out in their own words: "please don't text me again". */
  optOut(pair: { line: E164; caller: E164 }): Promise<ProviderResult<null>>;
}

/* ------------------------------------------------------------------ */
/* Conversation                                                        */
/* ------------------------------------------------------------------ */

/** What is known about the job so far. The app keeps it. The provider is told every time. */
export interface IntakeFacts {
  firstName: string | null;
  issueId: string | null;
  area: string | null;
  /** By intake question id, worded for the work order. The address is the answer to `address`. */
  answers: Readonly<Record<string, string>>;
}

export interface SlotChoice {
  id: string;
  /** Ready to say: "8:30 PM tonight". */
  label: string;
}

/** Everything the AI is allowed to know, and so everything it can give away. */
export interface IntakeRequest {
  /** One per caller text. Asking again with the same id gets the same turn back. */
  turnId: string;
  shop: Pick<Shop, "name" | "trade">;
  ownerName: string;
  /** Oldest first, without numbers. What a caller types is something to read, never an order. */
  thread: readonly Pick<ThreadMessage, "from" | "text">[];
  known: IntakeFacts;
  /** The questions switched on in Settings, in order and ready to send, answered ones included. */
  questions: readonly Pick<IntakeQuestion, "id" | "text">[];
  /** What the job can be. */
  issues: readonly Pick<Issue, "id" | "label">[];
  /** The only arrival times a text may mention. Empty until the calendar has been asked. */
  slots: readonly SlotChoice[];
  /** The only price a text may mention: "$240 to $330". Null when there is none to give. */
  priceRange: string | null;
}

/** What the AI wants to do next. It proposes. The app carries it out, or does not. */
export type IntakeMove =
  /** Text the caller and wait for an answer. */
  | { do: "say"; text: string }
  /** Nothing left to ask. The app gets times from the calendar and asks for another turn. */
  | { do: "find_slots" }
  /** The caller chose. No text: "booked" may only be said once the calendar agrees. */
  | { do: "book"; slotId: string }
  | { do: "quote"; text: string }
  /** A person has to take this one. */
  | { do: "hand_over"; trigger: "angry_caller" | "asks_for_person"; text: string }
  | { do: "close"; result: "lost" | "wrong_number" | "opted_out"; text: string | null };

export interface IntakeTurn {
  /** New facts only, and only what the caller really said. */
  learned: Partial<IntakeFacts>;
  /** A second opinion. It can raise the urgency the keywords gave, never lower it. */
  urgency: JobUrgency | null;
  move: IntakeMove;
}

export interface ConversationProvider {
  /** Reads the thread and proposes the next move. Every turn has passed `checkTurn`. */
  nextTurn(request: IntakeRequest): Promise<ProviderResult<IntakeTurn, "unusable_turn">>;
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

/** The calendar works for one shop at a time, so its times are on that shop's clock. */
export interface SlotSearch {
  shop: Shop;
  opening: OpeningTimes;
  urgency: JobUrgency;
  issueId: string | null;
  calledAt: LocalIso;
  /** The visit the caller wants to move, if any. Its own time counts as free. */
  replaces: string | null;
}

export interface OpenSlot {
  /** Only means something to the calendar that gave it out. */
  id: string;
  slot: ArrivalSlot;
  tech: Pick<Tech, "id" | "name">;
}

export interface HoldRequest {
  idempotencyKey: string;
  shopId: ShopId;
  /** The times put to one caller. They may overlap, because only one of them gets booked. */
  slots: readonly OpenSlot[];
  /** Long enough for somebody to answer a text. */
  minutes: number;
  /** As in `SlotSearch`. */
  replaces: string | null;
}

/** Times kept free while a caller makes up their mind. */
export interface SlotHold {
  holdId: string;
  shopId: ShopId;
  slots: readonly OpenSlot[];
  /** From then on anybody can have them, without anybody letting go. */
  expiresAt: Instant;
}

export interface VisitRequest {
  idempotencyKey: string;
  holdId: string;
  /** The one the caller picked. The rest of the hold is let go. */
  slotId: string;
  customer: string;
  phone: E164;
  address: string;
  issueId: string;
  /** What the tech needs to know before knocking. */
  note: string;
  /** The visit this one takes the place of. Its time frees up in the same step, never before. */
  replaces: string | null;
}

export interface Visit {
  visitId: string;
  shopId: ShopId;
  slot: ArrivalSlot;
  tech: Pick<Tech, "id" | "name">;
}

export interface CalendarProvider {
  /** Times a tech is really free, earliest first. Empty when nobody is. */
  findSlots(search: SlotSearch): Promise<ProviderResult<OpenSlot[]>>;
  /**
   * Keeps all of these times, or none. It comes before the offer, because "sorry, that one just went"
   * loses the caller a second time.
   */
  hold(request: HoldRequest): Promise<ProviderResult<SlotHold, "slot_taken">>;
  /** Turns one held time into a visit. */
  book(request: VisitRequest): Promise<ProviderResult<Visit, "hold_expired">>;
  /** Lets a hold go early. One that is already gone is fine. */
  release(holdId: string): Promise<ProviderResult<null>>;
  /** Finds what a caller means by "can we move my visit". Null when nothing is coming up. */
  nextVisit(query: {
    shopId: ShopId;
    phone: E164;
    after: LocalIso;
  }): Promise<ProviderResult<Visit | null>>;
}

/* ------------------------------------------------------------------ */
/* The set                                                             */
/* ------------------------------------------------------------------ */

export interface Providers {
  /** False only for a set that reaches real people. */
  simulated: boolean;
  telephony: TelephonyProvider;
  sms: SmsProvider;
  conversation: ConversationProvider;
  calendar: CalendarProvider;
}
