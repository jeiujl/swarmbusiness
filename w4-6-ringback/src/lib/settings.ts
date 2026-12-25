import {
  ESCALATION_TRIGGERS,
  HOLIDAY_CALENDARS,
  type ClockTime,
  type EscalationSettings,
  type HolidayCalendar,
  type IntakeQuestion,
  type ShopSettings,
  type WeekHours,
} from "./types";

/**
 * The most a setting can hold. Inputs should stop at the same numbers: anything past them is treated
 * as damage and goes back to the factory value on the next visit.
 */
export const SETTINGS_LIMITS = {
  greeting: 640,
  customQuestions: 20,
  questionText: 320,
  questionLabel: 60,
  demoReply: 320,
  keywords: 100,
  keyword: 60,
  serviceAreas: 100,
  serviceArea: 60,
  ownerName: 60,
  ownerNumber: 24,
  /** Also the ceiling for the high-value alert. */
  jobValue: 1_000_000,
  minNoReplyMinutes: 1,
  maxNoReplyMinutes: 1440,
} as const;

/** The same for what an agency writes on the prospecting screen. */
export const PROSPECTING_LIMITS = {
  sender: 60,
  agency: 60,
  draft: 2000,
  note: 1000,
} as const;

/** The one question that is always asked. Without it nobody can be sent anywhere. */
const ADDRESS_QUESTION = "address";
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
/** Masked or not, but with some digits in it. */
const PHONE = /^(?=.*\d)[\d•()+. -]+$/;

/**
 * Turns whatever was in storage into settings the app can trust. Never throws. Every field stands on
 * its own: a damaged one goes back to the shop's default and the rest of the owner's changes stay.
 */
export function sanitizeSettings(value: unknown, defaults: ShopSettings): ShopSettings {
  const greetings = asRecord(section(value, "greetings"));
  const prices = asRecord(section(value, "jobValues"));

  return {
    hours: cleanWeek(section(value, "hours"), defaults.hours),
    holidays: cleanCalendar(section(value, "holidays"), defaults.holidays),
    greetings: {
      afterHours: text(greetings.afterHours, "greeting") ?? defaults.greetings.afterHours,
      onJob: text(greetings.onJob, "greeting") ?? defaults.greetings.onJob,
    },
    intakeQuestions: cleanQuestions(section(value, "intakeQuestions"), defaults.intakeQuestions),
    emergencyKeywords: cleanList(
      section(value, "emergencyKeywords"),
      defaults.emergencyKeywords,
      "keyword",
      SETTINGS_LIMITS.keywords,
    ),
    escalation: cleanEscalation(section(value, "escalation"), defaults.escalation),
    serviceAreas: cleanList(
      section(value, "serviceAreas"),
      defaults.serviceAreas,
      "serviceArea",
      SETTINGS_LIMITS.serviceAreas,
    ),
    // Only the trade's own issues. Prices for anything else would never be looked up.
    jobValues: Object.fromEntries(
      Object.entries(defaults.jobValues).map(([issueId, fallback]) => [
        issueId,
        amount(prices[issueId], fallback),
      ]),
    ),
  };
}

function cleanWeek(value: unknown, defaults: WeekHours): WeekHours {
  const days: unknown[] = Array.isArray(value) ? value : [];
  return defaults.map((day, index) => {
    const stored = asRecord(days[index]);
    const open = flag(stored.open, day.open);
    const from = clock(stored.from, day.from);
    const to = clock(stored.to, day.to);
    // Half a stored day patched with half a default one can end up closing before it opens.
    const patched = from !== stored.from || to !== stored.to;
    return patched && to <= from ? { ...day, open } : { open, from, to };
  }) as WeekHours;
}

/** Null is an answer: the shop works through the holidays. */
function cleanCalendar(value: unknown, fallback: HolidayCalendar | null): HolidayCalendar | null {
  if (value === null) return null;
  return HOLIDAY_CALENDARS.find((calendar) => calendar === value) ?? fallback;
}

/** Keeps the owner's order. Built-in questions can be switched off but not removed. */
function cleanQuestions(value: unknown, defaults: readonly IntakeQuestion[]): IntakeQuestion[] {
  const kept = new Map<string, IntakeQuestion>();
  let custom = 0;

  for (const item of Array.isArray(value) ? value : []) {
    const stored = asRecord(item);
    const id = text(stored.id, "questionLabel");
    if (!id || kept.has(id)) continue;

    const builtIn = defaults.find((question) => question.id === id);
    const wording = text(stored.text, "questionText") ?? builtIn?.text;
    if (!wording) continue;
    if (!builtIn) {
      // Not the owner's and not ours: a question from another version that no caller can answer.
      if (stored.custom !== true || custom === SETTINGS_LIMITS.customQuestions) continue;
      custom += 1;
    }

    kept.set(id, {
      id,
      label: text(stored.label, "questionLabel") ?? builtIn?.label ?? "Question",
      text: wording,
      enabled: id === ADDRESS_QUESTION || flag(stored.enabled, builtIn?.enabled ?? true),
      custom: !builtIn,
      demoReply: text(stored.demoReply, "demoReply") ?? builtIn?.demoReply ?? "",
    });
  }

  const missing = defaults.filter((question) => !kept.has(question.id));
  return [...kept.values(), ...missing.map((question) => ({ ...question }))];
}

/** Tidied and without repeats. A list the owner emptied stays empty, one full of rubbish does not. */
function cleanList(
  value: unknown,
  defaults: readonly string[],
  limit: "keyword" | "serviceArea",
  most: number,
): string[] {
  if (!Array.isArray(value)) return [...defaults];
  const kept = new Map<string, string>();
  for (const item of value) {
    const entry = text(item, limit)?.replace(/\s+/g, " ");
    if (entry && !kept.has(entry.toLowerCase())) kept.set(entry.toLowerCase(), entry);
  }
  if (value.length > 0 && kept.size === 0) return [...defaults];
  return [...kept.values()].slice(0, most);
}

function cleanEscalation(value: unknown, defaults: EscalationSettings): EscalationSettings {
  const stored = asRecord(value);
  const storedRules = asRecord(stored.rules);
  const rules = { ...defaults.rules };
  for (const trigger of ESCALATION_TRIGGERS) {
    rules[trigger] = flag(storedRules[trigger], rules[trigger]);
  }

  const number = text(stored.ownerNumber, "ownerNumber");
  return {
    ownerName: text(stored.ownerName, "ownerName") ?? defaults.ownerName,
    ownerNumber: number && PHONE.test(number) ? number : defaults.ownerNumber,
    rules,
    highValueThreshold: amount(stored.highValueThreshold, defaults.highValueThreshold),
    noReplyMinutes: amount(
      stored.noReplyMinutes,
      defaults.noReplyMinutes,
      SETTINGS_LIMITS.minNoReplyMinutes,
      SETTINGS_LIMITS.maxNoReplyMinutes,
    ),
  };
}

/* ------------------------------------------------------------------ */
/* One value at a time                                                 */
/* ------------------------------------------------------------------ */

/**
 * One part of the settings as plain data. They are only ever stored as JSON, so whatever does not
 * survive the trip was never ours. A part that cannot be read at all does not take the rest with it.
 */
function section(value: unknown, key: keyof ShopSettings): unknown {
  try {
    return JSON.parse(JSON.stringify(asRecord(value)[key]));
  } catch {
    return undefined;
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

type TextLimit = Exclude<
  keyof typeof SETTINGS_LIMITS,
  "customQuestions" | "keywords" | "serviceAreas" | `${string}Minutes` | "jobValue"
>;

/** Trimmed text, or null when it is blank, too long or not text at all. */
function text(value: unknown, limit: TextLimit): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= SETTINGS_LIMITS[limit] ? trimmed : null;
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function clock(value: unknown, fallback: ClockTime): ClockTime {
  return typeof value === "string" && CLOCK.test(value) ? value : fallback;
}

function amount(
  value: unknown,
  fallback: number,
  min = 0,
  max: number = SETTINGS_LIMITS.jobValue,
): number {
  // NaN and Infinity turn into null on the way through storage, so a number here is a real one.
  return typeof value === "number" && value >= min && value <= max ? value : fallback;
}
