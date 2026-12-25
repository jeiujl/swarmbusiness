import { opensOn } from "./hours";
import { matchKeywords } from "./keywords";
import { SETTINGS_LIMITS } from "./settings";
import type { DayHours, IntakeQuestion, ShopSettings, WeekHours } from "./types";

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

/** The parts of the Settings screen, in reading order. Links use them: `/settings#hours`. */
export const SETTINGS_SECTIONS = [
  "hours",
  "greetings",
  "questions",
  "emergency",
  "alerts",
  "area",
  "values",
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

const STORED_AS: Readonly<Record<SettingsSection, keyof ShopSettings>> = {
  hours: "hours",
  greetings: "greetings",
  questions: "intakeQuestions",
  emergency: "emergencyKeywords",
  alerts: "escalation",
  area: "serviceAreas",
  values: "jobValues",
};

/** Which sections no longer read the way the shop started out. */
export function changedSections(settings: ShopSettings, original: ShopSettings): SettingsSection[] {
  if (settings === original) return [];
  return SETTINGS_SECTIONS.filter((section) => {
    const key = STORED_AS[section];
    return !isSame(settings[key], original[key]);
  });
}

export function restoreSection(
  settings: ShopSettings,
  original: ShopSettings,
  section: SettingsSection,
): ShopSettings {
  const key = STORED_AS[section];
  return { ...settings, [key]: original[key] };
}

/** Settings are plain data, so comparing them piece by piece is enough. */
function isSame(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const [left, right] = [Object.entries(a), new Map(Object.entries(b))];
  return (
    left.length === right.size &&
    left.every(([key, value]) => right.has(key) && isSame(value, right.get(key)))
  );
}

/* ------------------------------------------------------------------ */
/* Lists                                                               */
/* ------------------------------------------------------------------ */

/** Takes an item out and puts it back at `to`. Anything out of range leaves the order alone. */
export function moveItem<Item>(list: readonly Item[], from: number, to: number): Item[] {
  const next = [...list];
  if (from === to || !(from in list) || !(to in list)) return next;
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/* ------------------------------------------------------------------ */
/* Business hours                                                      */
/* ------------------------------------------------------------------ */

export type WeekdayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Monday first, the way a trade shop reads its week. */
export const WEEK_ORDER: readonly WeekdayIndex[] = [1, 2, 3, 4, 5, 6, 0];

export const isWorkday = (day: WeekdayIndex) => day >= 1 && day <= 5;

/**
 * Why these hours cannot be saved. The app would treat such a day as closed, which is not what
 * somebody typing two times meant.
 */
export function hoursProblem(day: DayHours): "closes_at_midnight" | "closes_before_opening" | null {
  if (!day.open || opensOn(day)) return null;
  return day.to === "00:00" ? "closes_at_midnight" : "closes_before_opening";
}

export function withDay(week: WeekHours, day: WeekdayIndex, hours: DayHours): WeekHours {
  return week.map((current, index) => (index === day ? hours : current)) as WeekHours;
}

/** One day's hours on every day from Monday to Friday. The weekend stays as it is. */
export function copyToWorkdays(week: WeekHours, from: WeekdayIndex): WeekHours {
  const source = week[from];
  return week.map((current, index) =>
    isWorkday(index as WeekdayIndex) ? { ...source } : current,
  ) as WeekHours;
}

/* ------------------------------------------------------------------ */
/* First texts                                                         */
/* ------------------------------------------------------------------ */

/** What a greeting can have filled in. */
export const GREETING_TOKENS = ["shop", "owner", "opens"] as const;
export type GreetingToken = (typeof GREETING_TOKENS)[number];

/** Things in curly brackets that nothing will be filled in for: "{name}", each once. */
export function unknownTokens(greeting: string): string[] {
  const known = new Set<string>(GREETING_TOKENS);
  const found = greeting.match(/\{[^{}\n]*\}/g) ?? [];
  return [...new Set(found)].filter((token) => !known.has(token.slice(1, -1).trim().toLowerCase()));
}

export interface Insertion {
  text: string;
  /** Where the cursor goes afterwards. */
  cursor: number;
}

/**
 * Puts a token where the cursor is, or over what is selected, with a space on either side where words
 * would run together. Null when the result would be longer than a greeting may be.
 */
export function insertToken(
  greeting: string,
  token: GreetingToken,
  selection: { start: number; end: number },
): Insertion | null {
  const [before, after] = [greeting.slice(0, selection.start), greeting.slice(selection.end)];
  const lead = /[^\s(“"‘]$/.test(before) ? " " : "";
  const tail = /^[\p{L}\p{N}{]/u.test(after) ? " " : "";
  const inserted = `${lead}{${token}}${tail}`;
  const text = before + inserted + after;
  if (text.length > SETTINGS_LIMITS.greeting) return null;
  return { text, cursor: before.length + inserted.length };
}

/* ------------------------------------------------------------------ */
/* Intake questions                                                    */
/* ------------------------------------------------------------------ */

/** Without an address nobody can be sent anywhere, so this question is always asked. */
export const isAlwaysAsked = ({ id }: Pick<IntakeQuestion, "id">) => id === "address";

export function canAddQuestion(questions: readonly IntakeQuestion[]): boolean {
  return questions.filter(({ custom }) => custom).length < SETTINGS_LIMITS.customQuestions;
}

/** A question the owner wrote. Without a short name it goes on the work order under its own words. */
export function customQuestion(
  questions: readonly IntakeQuestion[],
  { label, text, demoReply }: Pick<IntakeQuestion, "label" | "text" | "demoReply">,
): IntakeQuestion {
  const taken = new Set(questions.map(({ id }) => id));
  let number = 1;
  while (taken.has(`custom-${number}`)) number += 1;
  return {
    id: `custom-${number}`,
    label: label.trim() || shorten(text.trim(), SETTINGS_LIMITS.questionLabel),
    text: text.trim(),
    enabled: true,
    custom: true,
    demoReply: demoReply.trim(),
  };
}

/** Cuts at the last whole word that fits. */
function shorten(text: string, most: number): string {
  if (text.length <= most) return text;
  const room = text.slice(0, most - 1);
  const cut = room.lastIndexOf(" ");
  return `${(cut > most / 2 ? room.slice(0, cut) : room).replace(/[\s,.;:]+$/, "")}…`;
}

/* ------------------------------------------------------------------ */
/* Emergency words                                                     */
/* ------------------------------------------------------------------ */

export interface Verdict {
  emergency: boolean;
  /** The words that make it one, as they were typed, each once. */
  because: string[];
  /** Words from the list that the message itself denies: the "flooding" in "not flooding". */
  ruledOut: string[];
}

/** How RingBack would read a text on its own, before it knows anything else about the call. */
export function judgeMessage(text: string, keywords: readonly string[]): Verdict {
  const once = new Map<string, { word: string; negated: boolean }>();
  for (const { text: word, negated } of matchKeywords(text, keywords)) {
    const key = word.toLowerCase();
    const known = once.get(key);
    // Said once and denied once still counts as said.
    if (!known || (known.negated && !negated))
      once.set(key, { word: known?.word ?? word, negated });
  }
  const words = [...once.values()];
  const because = words.filter(({ negated }) => !negated).map(({ word }) => word);
  const ruledOut = words.filter(({ negated }) => negated).map(({ word }) => word);
  return { emergency: because.length > 0, because, ruledOut };
}

/* ------------------------------------------------------------------ */
/* Owner alerts                                                        */
/* ------------------------------------------------------------------ */

const MASKED = /^\d{3}-•••-••\d{2}$/;

/**
 * Reads the number alerts go to and hides the middle of it, so a real one typed during a call is never
 * shown or stored. Null until it is complete.
 */
export function maskTypedNumber(typed: string): string | null {
  const text = typed.trim();
  if (MASKED.test(text)) return text;
  const digits = text.replace(/[\s().+-]/g, "").replace(/^1(?=\d{10}$)/, "");
  return /^\d{10}$/.test(digits) ? `${digits.slice(0, 3)}-•••-••${digits.slice(-2)}` : null;
}
