/** Turns one industry's stories into the workspace the app runs on, for a given "now". */

import {
  STAGE_KEYS,
  type Appointment,
  type Lead,
  type StageKey,
  type TimelineEvent,
  type Workspace,
} from "@/lib/types";
import type { DiaryEntry, Industry } from "./author";
import { isFree, startsOn, timeOn, workdayFrom, type Booked } from "./calendar";
import { playContact } from "./play";

const MINUTE = 60_000;

/** "roofing" + "Marisol Treviño" -> "roofing_marisol-trevino" */
function leadIdFor(verticalId: string, name: string, taken: ReadonlySet<string>): string {
  const slug = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const base = `${verticalId}_${slug}`;
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** `taken` are visits somebody already booked by hand, which the sample has to work around. */
export function build(industry: Industry, now: number, taken: readonly Booked[] = []): Workspace {
  const month = new Date(now).getMonth() + 1;
  const isInSeason = ({ months }: { months?: readonly number[] }) =>
    !months || months.includes(month);

  const leads: Record<string, Lead> = {};
  const events: Record<string, TimelineEvent[]> = {};
  const appointments: Appointment[] = [];
  const booked: Booked[] = [...taken];
  const quotes: Workspace["quotes"] = [];
  const idByName = new Map<string, string>();

  for (const seed of industry.contacts.filter(isInSeason)) {
    const id = leadIdFor(industry.config.id, seed.name, new Set(Object.keys(leads)));
    const duplicateOf = seed.duplicateOf && idByName.get(seed.duplicateOf);
    const played = playContact(seed, id, { industry, now, booked, duplicateOf });
    leads[id] = played.lead;
    events[id] = played.events;
    appointments.push(...played.appointments);
    booked.push(...played.appointments);
    if (played.quote) quotes.push(played.quote);
    idByName.set(seed.name, id);
  }

  for (const [index, entry] of industry.diary.filter(isInSeason).entries()) {
    const visit = diaryVisit(entry, `${industry.config.id}-diary${index + 1}`, industry, now);
    if (visit && isFree(booked, visit.assigneeId, visit.startAt, visit.durationMin)) {
      appointments.push(visit);
      booked.push(visit);
    }
  }

  return {
    leads,
    board: boardOf(Object.values(leads)),
    events,
    appointments: appointments.sort((a, b) => a.startAt - b.startAt),
    quotes: quotes.sort((a, b) => b.createdAt - a.createdAt),
    sequences: structuredClone(industry.sequences),
    roi: { ...industry.config.roiDefaults },
  };
}

/** Existing work for today and the days around it. Null when the business is closed then, or it is under way. */
function diaryVisit(
  { title, customer, with: assigneeId, day, on, time, minutes, location }: DiaryEntry,
  id: string,
  { schedule, premises, config }: Industry,
  now: number,
): Appointment | null {
  const date = day === 0 ? new Date(now) : workdayFrom(schedule, now, day);
  const startAt = timeOn(date, time);
  if (on && !on.includes(date.getDay())) return null;
  if (!startsOn(schedule, date, minutes).includes(startAt)) return null;
  const isOver = startAt + minutes * MINUTE <= now;
  if (startAt <= now && !isOver) return null;
  return {
    id,
    leadId: null,
    title,
    customer,
    assigneeId,
    startAt,
    durationMin: minutes,
    location: location ?? premises ?? config.business.city,
    status: isOver ? "done" : "confirmed",
    bookedBy: "human",
  };
}

/** Most recently touched on top, the way a board looks at the start of a day. */
function boardOf(leads: Lead[]): Record<StageKey, string[]> {
  const board = Object.fromEntries(STAGE_KEYS.map((stage) => [stage, [] as string[]])) as Record<
    StageKey,
    string[]
  >;
  leads
    .filter((lead) => lead.kind === "lead")
    .sort((a, b) => b.lastActivityAt - a.lastActivityAt)
    .forEach((lead) => board[lead.stage].push(lead.id));
  return board;
}
