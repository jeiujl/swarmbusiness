import { fmtDateShort, fmtTime, sayRepeat } from "@/lib/sim/clock";
import { describe as inWords, summarize } from "@/lib/sim/summary";
import type { Card, CardKind, Message, Nudge, World } from "@/lib/sim/types";
import type { Approval, Entry, EntryKind, EntryLine, EntryStatus } from "./types";

/* What this visitor has had done so far, in the same shape as the sample history. */

const KIND: Partial<Record<CardKind, EntryKind>> = {
  reservation: "booking", fare: "watch", split: "split", outbound: "message", briefing: "briefing", agenda: "calendar",
  tracking: "package", prep: "prep", event: "calendar", reminder: "reminder", facts: "answer",
};
/** When one reply shows several cards, the entry is about the first of these. */
const WEIGHT: CardKind[] = ["reservation", "split", "fare", "prep", "tracking", "event", "outbound", "reminder", "briefing", "agenda", "facts"];

function standing(card: Card): { status: EntryStatus; approval: Approval } {
  switch (card.kind) {
    case "reservation":
      return card.state === "booked" ? { status: "done", approval: "yes" } : card.state === "held" ? { status: "waiting", approval: "waiting" } : { status: "declined", approval: "no" };
    case "outbound":
      return card.state === "sent" || card.state === "replied"
        ? { status: "done", approval: "yes" }
        : card.state === "scheduled"
          ? { status: "scheduled", approval: "yes" }
          : card.state === "draft"
            ? { status: "waiting", approval: "waiting" }
            : { status: "declined", approval: "no" };
    case "split":
      return card.state === "draft" ? { status: "waiting", approval: "waiting" } : { status: "done", approval: "yes" };
    case "fare":
      return card.state === "booked" ? { status: "done", approval: "yes" } : { status: "scheduled", approval: "waiting" };
    case "event":
      return { status: card.state === "cancelled" ? "cancelled" : "done", approval: "not-needed" };
    case "reminder":
      return { status: card.state === "set" ? "scheduled" : card.state === "done" ? "done" : "cancelled", approval: "not-needed" };
    default:
      return { status: "done", approval: "not-needed" };
  }
}

/** Things picked up from an answer to something else. They belong to that errand, not to one of their own. */
const PICKED_UP = new Set(["dinner-budget", "dinner-time", "fare-style", "side-gate", "briefing-time"]);
/** Nudges someone asked for, as opposed to the ones TextPilot adds around a booking. */
const ASKED_FOR = /^(?:r-|timer$|briefing$)/;

const line = (m: Message, now: number): EntryLine => ({ from: m.from, at: m.at, text: inWords(m, now) });

export function liveEntries(w: World): Entry[] {
  const turns = new Map<number, Message[]>();
  for (const m of w.messages) if (m.turn > 0) turns.set(m.turn, [...(turns.get(m.turn) ?? []), m]);

  const entries: Entry[] = [];
  for (const [turn, messages] of turns) {
    const mine = messages.find((m) => m.from === "me" && m.kind === "text");
    const cards = messages.flatMap((m) => (m.kind === "card" && KIND[m.card.kind] ? [m] : []));
    const lead = cards.sort((a, b) => WEIGHT.indexOf(a.card.kind) - WEIGHT.indexOf(b.card.kind))[0];
    const markers = new Set(messages.flatMap((m) => (m.kind === "marker" && m.itemId ? [m.itemId] : [])));
    const learned = w.memories.find((m) => markers.has(m.id) && m.quote && !PICKED_UP.has(m.key));
    const ids = new Set(messages.map((m) => m.id));
    const nudge = lead ? undefined : w.nudges.find((n) => !n.seeded && ASKED_FOR.test(n.key) && n.messageId && ids.has(n.messageId));
    const thread = messages.filter((m) => m.kind !== "marker").map((m) => line(m, w.now));

    if (!lead && !learned && !nudge) {
      // A short answer such as "Book it" belongs to whatever it was answering.
      const last = entries.at(-1);
      if (last && mine) {
        last.texts += 1;
        last.thread.push(...thread);
      }
      continue;
    }

    const card = lead?.card;
    const s = card && summarize(card, w.now);
    // "Somewhere cheaper" is the same dinner, still being decided.
    const before = entries.at(-1);
    const again = card?.kind === "reservation" && before?.kind === "booking" && before.status !== "done" ? entries.pop() : undefined;
    entries.push({
      id: again?.id ?? `live-${turn}`,
      at: again?.at ?? messages[0].at,
      doneAt: messages.at(-1)!.at,
      kind: card ? KIND[card.kind]! : nudge ? "reminder" : "memory",
      ...(card ? standing(card) : { status: nudge && nudge.status !== "done" ? ("scheduled" as const) : ("done" as const), approval: "not-needed" as const }),
      ask: again?.ask ?? (mine?.kind === "text" ? mine.text : ""),
      title: s?.title ?? nudge?.title ?? learned!.text,
      detail: s?.lines[0] ?? (nudge ? nudgeWhen(nudge) : undefined),
      people: peopleOn(card),
      place: card?.kind === "reservation" ? card.place : card?.kind === "event" ? card.place : undefined,
      amount: card?.kind === "split" ? card.totalCents : card?.kind === "fare" && card.state === "booked" ? card.price * 100 : undefined,
      saved: card?.kind === "fare" && card.state === "booked" ? Math.max(0, card.history[0] - card.price) * 100 : undefined,
      texts: (again?.texts ?? 0) + (mine ? 1 : 0),
      thread: [...(again?.thread ?? []), ...thread],
      live: { messageId: (lead ?? mine ?? messages[0]).id },
    });
  }
  return entries;
}

function nudgeWhen(n: Nudge): string | undefined {
  if (n.at === undefined) return n.trigger;
  return n.repeat ? `${sayRepeat(n.repeat, n.at)} at ${fmtTime(n.at, "short")}` : `${fmtDateShort(n.at)} at ${fmtTime(n.at, "short")}`;
}

function peopleOn(card: Card | undefined): string[] {
  switch (card?.kind) {
    case "outbound":
      return card.to.split(/, | and /);
    case "event":
      return card.people ?? [];
    case "prep":
      return card.people.map((p) => p.name);
    case "split":
      return card.shares.map((x) => x.who).filter((x) => x !== "You");
    default:
      return [];
  }
}
