import { toCsv, type CsvCell } from "./csv";
import { count, plural } from "./format";
import { PROSPECT_STAGE_LABEL, TEST_RESULT_LABEL, TRADE_LABEL } from "./labels";
import {
  dayOf,
  daysBetween,
  formatDayLong,
  formatDayTime,
  formatTime,
  parseLocal,
  weekday,
} from "./time";
import type {
  DayKey,
  LocalIso,
  Prospect,
  ProspectPatch,
  ProspectStage,
  RankedProspect,
  ScoreReason,
  Shop,
  TestCall,
  TestCallResult,
  Trade,
} from "./types";

/* ------------------------------------------------------------------ */
/* Who to call first                                                   */
/* ------------------------------------------------------------------ */

/** What one test call says about the need. A shop's calls are averaged, so testing more is fair. */
const CALL_POINTS: Record<TestCallResult, number> = { no_answer: 45, voicemail: 32, answered: 0 };

/**
 * Reviews stand in for how much work comes through the door, which nobody outside the shop knows. The
 * steps are wide on purpose: 212 or 229 reviews says the same thing about a shop, 19 or 229 does not.
 */
const REVIEW_STEPS = [
  { from: 200, points: 25, says: "a very busy shop" },
  { from: 100, points: 20, says: "a busy shop" },
  { from: 50, points: 15, says: "steady work" },
  { from: 25, points: 10, says: "some work coming in" },
  { from: 10, points: 5, says: "not many yet" },
  { from: 0, points: 0, says: "too few to tell" },
] as const;

const PROMISE_POINTS = 15;
const NO_BOOKING_POINTS = 8;
const NO_WEBSITE_POINTS = 7;

const isMissed = (call: TestCall) => call.result !== "answered";

/** The newest test call, or null for a shop nobody has rung yet. */
export function lastCall(prospect: Pick<Prospect, "testCalls">): TestCall | null {
  return prospect.testCalls[0] ?? null;
}

/** Somebody missed at least one test call, so there is something to talk about. */
export function hasMissed(prospect: Pick<Prospect, "testCalls">): boolean {
  return prospect.testCalls.some(isMissed);
}

const OUT_LOUD: Record<TestCallResult, string> = {
  no_answer: "Rang out",
  voicemail: "Voicemail",
  answered: "Picked up",
};
const WORST_FIRST: readonly TestCallResult[] = ["no_answer", "voicemail", "answered"];

const times = (amount: number) =>
  amount === 1 ? "once" : amount === 2 ? "twice" : `${count(amount)} times`;

/** "Rang out after 6 PM", "Voicemail both times", "Rang out twice, picked up once" */
function describeCalls(calls: readonly TestCall[]): string {
  const tally = WORST_FIRST.map((result) => ({
    says: OUT_LOUD[result],
    amount: calls.filter((call) => call.result === result).length,
  })).filter(({ amount }) => amount > 0);

  const [only, ...others] = tally;
  if (!only) return "Not called after 6 PM yet";
  if (others.length > 0) {
    const parts = tally.map(({ says, amount }) => `${says} ${times(amount)}`);
    return parts.map((part, index) => (index === 0 ? part : part.toLowerCase())).join(", ");
  }
  if (only.amount === 1) return `${only.says} after 6 PM`;
  return `${only.says} ${only.amount === 2 ? "both times" : `all ${count(only.amount)} times`}`;
}

/**
 * Why a shop is worth calling, in points. The same five questions in the same order for every shop,
 * with a plain answer even when it is worth nothing, so any score can be explained out loud.
 *
 *   Did they miss the call?          up to 45, the only reason to ring them at all
 *   Are they busy enough to pay?     up to 25
 *   Did they promise to be there?    15, for a shop that advertises 24/7 and still missed one
 *   Can a customer book online?      8 when not: the phone is the only way in
 *   Is there a website?              7 when not
 */
export function scoreReasons(prospect: Prospect): ScoreReason[] {
  const { testCalls, reviewCount, claims247, onlineBooking, website } = prospect;
  const missed = hasMissed(prospect);
  const total = testCalls.reduce((sum, call) => sum + CALL_POINTS[call.result], 0);
  const step = REVIEW_STEPS.find(({ from }) => reviewCount >= from);
  const promise = missed ? "Advertises 24/7 and still missed the call" : "Advertises 24/7";

  // Each line is a whole number, because the lines have to add up to the score on the screen.
  return [
    {
      label: describeCalls(testCalls),
      points: testCalls.length > 0 ? Math.round(total / testCalls.length) : 0,
      max: CALL_POINTS.no_answer,
    },
    {
      label: `${plural(reviewCount, "review")}, ${step?.says ?? "too few to tell"}`,
      points: step?.points ?? 0,
      max: REVIEW_STEPS[0].points,
    },
    {
      label: claims247 ? promise : "Does not advertise 24/7",
      points: claims247 && missed ? PROMISE_POINTS : 0,
      max: PROMISE_POINTS,
    },
    {
      label: onlineBooking ? "Takes bookings online" : "No online booking",
      points: onlineBooking ? 0 : NO_BOOKING_POINTS,
      max: NO_BOOKING_POINTS,
    },
    {
      label: website === null ? "No website" : `Has a website, ${website}`,
      points: website === null ? NO_WEBSITE_POINTS : 0,
      max: NO_WEBSITE_POINTS,
    },
  ];
}

const lastCallAt = (prospect: Prospect) => lastCall(prospect)?.at ?? "";

/** Later first. LocalIso strings sort in time order. */
const byLatestCall = (a: Prospect, b: Prospect) => {
  const [first, second] = [lastCallAt(a), lastCallAt(b)];
  return first === second ? 0 : first < second ? 1 : -1;
};

/**
 * Best opportunity first. A shop that has answered every test call has nothing to buy, so those come
 * last however well they do on everything else. Between equal scores the busier shop goes first, then
 * the one called most recently, because that call is still fresh on both ends.
 */
export function rankProspects(prospects: readonly Prospect[]): RankedProspect[] {
  return prospects
    .map((prospect) => {
      const reasons = scoreReasons(prospect);
      return { ...prospect, reasons, score: reasons.reduce((sum, { points }) => sum + points, 0) };
    })
    .sort(
      (a, b) =>
        Number(hasMissed(b)) - Number(hasMissed(a)) ||
        b.score - a.score ||
        b.reviewCount - a.reviewCount ||
        byLatestCall(a, b) ||
        a.name.localeCompare(b.name, "en"),
    )
    .map((prospect, index) => ({ ...prospect, rank: index + 1 }));
}

/** "1st", "2nd", "11th", "23rd" */
export function ordinal(value: number): string {
  const teens = value % 100 >= 11 && value % 100 <= 13;
  const ending = teens ? undefined : ["th", "st", "nd", "rd"][value % 10];
  return `${count(value)}${ending ?? "th"}`;
}

/* ------------------------------------------------------------------ */
/* What the whole list shows                                           */
/* ------------------------------------------------------------------ */

export interface ResultGroup<Item extends Prospect = Prospect> {
  result: TestCallResult;
  /** Those that advertise 24/7 come first, each part in the order given. */
  shops: Item[];
  advertise247: number;
}

export interface ProspectFindings<Item extends Prospect = Prospect> {
  /** Shops with at least one test call. */
  tested: number;
  /** Did not pick up the latest one. */
  missed: number;
  /** Of those, how many advertise 24/7. */
  missed247: number;
  /** Every tested shop, grouped by how its latest call ended. Worst first. */
  groups: ResultGroup<Item>[];
}

/** The sentence that sells the idea: how many did not pick up, and how many of those said they would. */
export function summarizeProspects<Item extends Prospect>(
  prospects: readonly Item[],
): ProspectFindings<Item> {
  const groups = WORST_FIRST.map((result) => {
    const shops = prospects.filter((prospect) => lastCall(prospect)?.result === result);
    const promised = shops.filter((shop) => shop.claims247);
    return {
      result,
      shops: [...promised, ...shops.filter((shop) => !shop.claims247)],
      advertise247: promised.length,
    };
  });
  const missed = groups.filter(({ result }) => result !== "answered");
  return {
    tested: groups.reduce((sum, { shops }) => sum + shops.length, 0),
    missed: missed.reduce((sum, { shops }) => sum + shops.length, 0),
    missed247: missed.reduce((sum, { advertise247 }) => sum + advertise247, 0),
    groups,
  };
}

/* ------------------------------------------------------------------ */
/* Following up                                                        */
/* ------------------------------------------------------------------ */

export type ProspectPatches = Readonly<Record<string, ProspectPatch>>;

/** What has been written down about one shop. Ids come out of links, so inherited names do not count. */
export function patchFor(patches: ProspectPatches, id: string): ProspectPatch {
  return (Object.hasOwn(patches, id) ? patches[id] : undefined) ?? {};
}

/** Every shop starts as "To contact". */
export function stageOf(patch: ProspectPatch): ProspectStage {
  return patch.stage ?? "to_contact";
}

export function countStages(
  prospects: readonly Prospect[],
  patches: ProspectPatches,
): Record<ProspectStage, number> {
  const counts: Record<ProspectStage, number> = {
    to_contact: 0,
    contacted: 0,
    demo_booked: 0,
    not_a_fit: 0,
  };
  for (const { id } of prospects) counts[stageOf(patchFor(patches, id))] += 1;
  return counts;
}

/** Who to call next: the best-ranked shop nobody has contacted, or the top one once all have been. */
export function nextToContact<Item extends Prospect>(
  ranked: readonly Item[],
  patches: ProspectPatches,
): Item | null {
  const waiting = ranked.find(({ id }) => stageOf(patchFor(patches, id)) === "to_contact");
  return waiting ?? ranked[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Filters and order                                                   */
/* ------------------------------------------------------------------ */

export interface ProspectFilters {
  /** Every word has to appear somewhere: name, trade, area, website, what the tester heard, the note. */
  query: string;
  /** Null lets everything through. */
  trade: Trade | null;
  /** How the latest test call ended. */
  result: TestCallResult | null;
  stage: ProspectStage | null;
  /** Keeps only shops that advertise 24/7. */
  advertises247: boolean;
  /** Keeps only shops without a website. */
  noWebsite: boolean;
}

export const NO_PROSPECT_FILTERS: ProspectFilters = {
  query: "",
  trade: null,
  result: null,
  stage: null,
  advertises247: false,
  noWebsite: false,
};

/** How many separate things are being filtered on. */
export function countProspectFilters(filters: ProspectFilters): number {
  const { query, trade, result, stage, advertises247, noWebsite } = filters;
  return [query.trim() !== "", trade, result, stage, advertises247, noWebsite].filter(Boolean)
    .length;
}

/** Accents, case and punctuation do not matter: "weatherby cole" finds Weatherby & Cole. */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "");

/** Typing in the search box runs this on every key, so a shop's text is only put together once. */
const searchable = new WeakMap<Prospect, string>();

function textOf(prospect: Prospect): string {
  let text = searchable.get(prospect);
  if (text === undefined) {
    const { name, trade, area, website, claims247, testCalls } = prospect;
    const call = lastCall(prospect);
    const parts = [name, TRADE_LABEL[trade], area, website ?? "No website"];
    if (claims247) parts.push("24/7");
    if (call) parts.push(TEST_RESULT_LABEL[call.result]);
    text = plain([...parts, ...testCalls.map(({ note }) => note)].join(" \n "));
    searchable.set(prospect, text);
  }
  return text;
}

/** The shops that match, in the order they came. */
export function filterProspects<Item extends Prospect>(
  prospects: readonly Item[],
  filters: ProspectFilters,
  patches: ProspectPatches,
): Item[] {
  const words = plain(filters.query).split(/\s+/).filter(Boolean);
  return prospects.filter((prospect) => {
    const patch = patchFor(patches, prospect.id);
    if (filters.trade !== null && prospect.trade !== filters.trade) return false;
    if (filters.result !== null && lastCall(prospect)?.result !== filters.result) return false;
    if (filters.stage !== null && stageOf(patch) !== filters.stage) return false;
    if (filters.advertises247 && !prospect.claims247) return false;
    if (filters.noWebsite && prospect.website !== null) return false;
    if (words.length === 0) return true;
    const text = patch.note ? `${textOf(prospect)} \n ${plain(patch.note)}` : textOf(prospect);
    return words.every((word) => text.includes(word));
  });
}

export type ProspectOrder = "score" | "reviews" | "last_call";

/** `desc` is the useful way round for all three: best score, most reviews, latest call. */
export function sortProspects(
  prospects: readonly RankedProspect[],
  order: ProspectOrder,
  direction: "asc" | "desc" = "desc",
): RankedProspect[] {
  const compare: Record<ProspectOrder, (a: RankedProspect, b: RankedProspect) => number> = {
    // By rank, not by score, so the list and the numbers beside it always agree.
    score: (a, b) => a.rank - b.rank,
    reviews: (a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating,
    last_call: byLatestCall,
  };
  const sign = direction === "desc" ? 1 : -1;
  return [...prospects].sort((a, b) => sign * compare[order](a, b) || a.rank - b.rank);
}

/* ------------------------------------------------------------------ */
/* Talking about a call                                                */
/* ------------------------------------------------------------------ */

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * The day of a test call the way somebody would say it on the demo day: "tonight", "this evening",
 * "last night", "yesterday", "Wednesday", "December 16". A weekday only means one day for a week.
 */
export function sayDay(moment: LocalIso, today: DayKey): string {
  const day = dayOf(moment);
  const ago = daysBetween(day, today);
  const late = parseLocal(moment).getHours() >= 19;
  if (ago === 0) return late ? "tonight" : "this evening";
  if (ago === 1) return late ? "last night" : "yesterday";
  if (ago > 1 && ago < 7) return WEEKDAYS[weekday(day)] ?? "";
  return formatDayLong(day).replace(/^\w+, /, "");
}

/** "last night at 9:22 PM" */
export function sayWhen(moment: LocalIso, today: DayKey): string {
  return `${sayDay(moment, today)} at ${formatTime(moment)}`;
}

/* ------------------------------------------------------------------ */
/* Showing them the product                                            */
/* ------------------------------------------------------------------ */

/** Water is what most restoration work starts with, so the plumber's burst pipe is their call too. */
const CLOSE_ENOUGH: Partial<Record<Trade, Trade>> = { restoration: "plumbing" };

/** The demo shop a prospect would recognise as their own, or null when none comes close. */
export function demoShopFor(trade: Trade, shops: readonly Shop[]): Shop | null {
  const inTrade = (wanted: Trade | undefined) => shops.find((shop) => shop.trade === wanted);
  return inTrade(trade) ?? inTrade(CLOSE_ENOUGH[trade]) ?? null;
}

/* ------------------------------------------------------------------ */
/* Taking the list elsewhere                                           */
/* ------------------------------------------------------------------ */

export interface ProspectRow {
  prospect: RankedProspect;
  patch: ProspectPatch;
  /** "Email", "Text message" or "Phone opener". */
  messageType: string;
  /** Exactly what the copy button would copy. */
  message: string;
}

/** "Fri Dec 18 7:41 PM. No answer, 10 rings. Never got as far as the hold music." */
const callInWords = (call: TestCall) =>
  `${formatDayTime(call.at)}. ${TEST_RESULT_LABEL[call.result]}, ${plural(call.rings, "ring")}. ${call.note}`;

const fromLastCall =
  (cell: (call: TestCall) => CsvCell) =>
  ({ prospect }: ProspectRow): CsvCell => {
    const call = lastCall(prospect);
    return call ? cell(call) : null;
  };

const COLUMNS: readonly { title: string; cell: (row: ProspectRow) => CsvCell }[] = [
  { title: "Rank", cell: ({ prospect }) => prospect.rank },
  { title: "Shop", cell: ({ prospect }) => prospect.name },
  { title: "Trade", cell: ({ prospect }) => TRADE_LABEL[prospect.trade] },
  { title: "Area", cell: ({ prospect }) => prospect.area },
  { title: "City", cell: ({ prospect }) => prospect.city },
  { title: "Score (of 100)", cell: ({ prospect }) => prospect.score },
  {
    title: "Why it ranks here",
    cell: ({ prospect }) =>
      prospect.reasons
        .filter(({ points }) => points > 0)
        .map(({ label, points }) => `${label} (${points})`)
        .join("; "),
  },
  { title: "Last test call", cell: fromLastCall((call) => dayOf(call.at)) },
  { title: "Time", cell: fromLastCall((call) => formatTime(call.at)) },
  { title: "Result", cell: fromLastCall((call) => TEST_RESULT_LABEL[call.result]) },
  { title: "Rings", cell: fromLastCall((call) => call.rings) },
  { title: "What the tester heard", cell: fromLastCall((call) => call.note) },
  {
    title: "Earlier test calls",
    cell: ({ prospect }) => prospect.testCalls.slice(1).map(callInWords).join(" | ") || null,
  },
  { title: "Website", cell: ({ prospect }) => prospect.website },
  { title: "Reviews", cell: ({ prospect }) => prospect.reviewCount },
  { title: "Rating", cell: ({ prospect }) => prospect.rating },
  { title: "Advertises 24/7", cell: ({ prospect }) => (prospect.claims247 ? "Yes" : "No") },
  { title: "Online booking", cell: ({ prospect }) => (prospect.onlineBooking ? "Yes" : "No") },
  { title: "Stage", cell: ({ patch }) => PROSPECT_STAGE_LABEL[stageOf(patch)] },
  { title: "Private note", cell: ({ patch }) => patch.note ?? null },
  { title: "Message type", cell: ({ messageType }) => messageType },
  { title: "Draft message (nothing is sent)", cell: ({ message }) => message },
  // The file outlives the screen it came from, so every row says that the shop is not a real one.
  { title: "Data source", cell: () => "Fictional shop, demo data" },
];

/** The list as a spreadsheet, in the order given. */
export function prospectsCsv(rows: readonly ProspectRow[]): string {
  return toCsv([
    COLUMNS.map((column) => column.title),
    ...rows.map((row) => COLUMNS.map((column) => column.cell(row))),
  ]);
}

/** "ringback-prospects-hamilton-2026-12-25.csv" */
export function prospectsFileName(city: string, today: DayKey): string {
  const slug = plain(city).trim().replace(/\s+/g, "-");
  return ["ringback-prospects", slug, today].filter(Boolean).join("-") + ".csv";
}
