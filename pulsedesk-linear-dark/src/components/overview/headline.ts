/** The one sentence the day comes down to, in numbers that can be checked against the list. */

import { latency, plural, startOfDay } from "@/lib/format";
import type { BusinessProfile, Lead } from "@/lib/types";

const HOUR = 3_600_000;
const MINUTE = 60_000;

/** Until the day has got going, the night is the better story. */
const SETTLED_AFTER = 2 * HOUR;

/** Slower than this did not come from the AI. */
const QUICK = MINUTE;

/** A number and its unit never end up on two lines. */
const unbroken = (text: string) => text.replaceAll(" ", "\u00a0");

/** "8 AM", "8:30 AM" */
export function hourLabel(hour: number): string {
  const minutes = Math.round((hour % 1) * 60);
  const clockHour = Math.floor(hour) % 12 || 12;
  const half = Math.floor(hour) % 24 < 12 ? "AM" : "PM";
  return unbroken(`${clockHour}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""} ${half}`);
}

/** The clock alone decides, so one more lead always makes the count go up. */
function countedSince(
  { openHour, closeHour }: Pick<BusinessProfile, "openHour" | "closeHour">,
  now: number,
): { from: number; label: string } {
  const today = startOfDay(now);
  const opened = today + openHour * HOUR;
  if (now >= opened + SETTLED_AFTER) return { from: opened, label: hourLabel(openHour) };
  return {
    from: startOfDay(today - HOUR) + closeHour * HOUR,
    label: `${hourLabel(closeHour)} yesterday`,
  };
}

function inWords(ms: number): string {
  return unbroken(ms < MINUTE ? `${(ms / 1000).toFixed(1)} seconds` : latency(ms));
}

function listed(parts: string[]): string {
  return parts.length < 2
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The whole pitch in one line. Null when either side has nothing to compare. */
export function comparison(beforeMs: number, nowMs: number): string | null {
  if (!(beforeMs > 0) || !(nowMs > 0)) return null;
  return `Leads typically waited ${inWords(beforeMs)} for an answer. Now it takes ${inWords(nowMs)}.`;
}

type Counted = Pick<Lead, "kind" | "createdAt" | "firstResponseMs">;

export function headline(
  contacts: Counted[],
  business: Pick<BusinessProfile, "openHour" | "closeHour">,
  now: number,
): string {
  const since = countedSince(business, now);
  const leads = contacts.filter(({ kind }) => kind === "lead");
  const recent = leads.filter(({ createdAt }) => createdAt >= since.from);
  const waits = (list: Counted[]) =>
    list.flatMap(({ firstResponseMs }) => (firstResponseMs === null ? [] : [firstResponseMs]));

  if (recent.length === 0) {
    const [last] = waits(leads.toSorted((a, b) => b.createdAt - a.createdAt));
    const story = last === undefined ? "" : ` The last one got an answer in ${inWords(last)}.`;
    return `No new leads since ${since.label}.${story}`;
  }

  const count = `${plural(recent.length, "lead")} since ${since.label}.`;
  const quick = waits(recent).filter((ms) => ms < QUICK);
  const waiting = recent.filter(({ firstResponseMs }) => firstResponseMs === null).length;
  const late = recent.length - quick.length - waiting;
  const limit = `in under ${unbroken(`${Math.floor(Math.max(...quick) / 1000) + 1} seconds`)}`;

  if (quick.length === recent.length) {
    if (recent.length === 1) return `${count} It got an answer in ${inWords(quick[0])}.`;
    return `${count} ${recent.length === 2 ? "Both" : "Every one"} got an answer ${limit}.`;
  }
  if (waiting === recent.length) {
    return `${count} ${waiting === 1 ? "It has" : "They have"} had no answer yet.`;
  }
  return `${count} ${listed([
    ...(quick.length > 0 ? [`${quick.length} got an answer ${limit}`] : []),
    ...(late > 0 ? [`${late} had to wait longer`] : []),
    ...(waiting > 0 ? [`${waiting} still ${waiting === 1 ? "has" : "have"} none`] : []),
  ])}.`;
}
