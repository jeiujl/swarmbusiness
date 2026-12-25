import { fmtDateShort, fmtDay, fmtRange, fmtTime, sayRepeat } from "./clock";
import { joinNames, money } from "./text";
import type { Card, Message, SimTime } from "./types";

export type CardSummary = {
  /** What kind of thing it is, e.g. "Reservation". */
  label: string;
  title: string;
  lines: string[];
  /** Where it stands, e.g. "Booked". */
  status?: string;
};

/**
 * A card in plain words. Used wherever the full card can't be drawn: screen
 * readers, the canvas behind shared clips, link previews and exports.
 */
export function summarize(card: Card, now: SimTime): CardSummary {
  switch (card.kind) {
    case "reservation":
      return {
        label: "Reservation",
        title: card.place,
        lines: [`${fmtDay(card.start, now)} at ${fmtTime(card.start)}, table for ${card.party}`, card.detail, ...(card.why ? [card.why] : [])],
        status: { held: "Holding", booked: "Booked", released: "Let go" }[card.state],
      };
    case "event":
      return {
        label: "Calendar",
        title: card.title,
        lines: [`${fmtDay(card.start, now)}, ${fmtRange(card.start, card.end)}`, ...(card.place ? [card.place] : [])],
        status: { added: "Added", moved: "Moved", cancelled: "Cancelled" }[card.state],
      };
    case "fare":
      return {
        label: "Fare",
        title: `${card.from} to ${card.to}, $${card.price}`,
        lines: [
          `${card.airline}, ${card.flight}, nonstop`,
          `${fmtDateShort(card.depart)}, ${fmtTime(card.depart)} to ${fmtTime(card.arrive)}`,
          ...(card.seat ? [`Seat ${card.seat}`] : []),
        ],
        status: { watching: `Watching for $${card.target}`, dropped: "Price dropped", booked: "Booked" }[card.state],
      };
    case "split":
      return {
        label: "Split",
        title: `${card.place}, ${money(card.totalCents)}`,
        lines: card.shares.map((s) => `${s.who} ${money(s.cents)}`),
        status: { draft: card.note, requested: "Requested", paid: "Paid" }[card.state],
      };
    case "outbound":
      return {
        label: card.via === "email" ? "Email" : "Text",
        title: `To ${card.to}`,
        lines: [...(card.subject ? [card.subject] : []), card.body, ...(card.reply ? [`${card.reply.from}: ${card.reply.text}`] : [])],
        status: {
          draft: "Draft",
          scheduled: card.sendAt ? `Sends at ${fmtTime(card.sendAt)}` : "Scheduled",
          sent: "Sent",
          replied: "Answered",
          discarded: "Not sent",
        }[card.state],
      };
    case "briefing":
      return {
        label: "Briefing",
        title: `${card.weather.now}°. ${card.weather.text}`,
        lines: [...card.items.map((i) => `${fmtTime(i.at)} ${i.title}`), ...card.todo.map((x) => `To do: ${x}`)],
      };
    case "agenda":
      return { label: "Calendar", title: fmtDay(card.day, now), lines: card.items.map((i) => `${fmtTime(i.at)} ${i.title}`) };
    case "tracking":
      return {
        label: "Package",
        title: card.item,
        lines: [
          card.state === "delivered" && card.deliveredAt ? `Delivered ${fmtTime(card.deliveredAt)}` : `Arriving ${fmtRange(card.window[0], card.window[1])}`,
          card.carrier,
          ...(card.note ? [card.note] : []),
        ],
        status: { moving: "On the truck", delivered: "Delivered" }[card.state],
      };
    case "prep":
      return {
        label: "Call prep",
        title: card.title,
        lines: [
          `${fmtDay(card.start, now)}, ${fmtRange(card.start, card.end)}`,
          `With ${joinNames(card.people.map((p) => p.name))}`,
          ...card.sections.map((s) => `${s.label}: ${s.text}`),
        ],
      };
    case "link":
      return { label: "Link", title: card.title, lines: [card.description] };
    case "facts":
      return { label: "Note", title: card.title, lines: card.items };
    case "reminder": {
      const when =
        card.at === undefined
          ? (card.trigger ?? "")
          : card.repeat
            ? `${sayRepeat(card.repeat, card.at)} at ${fmtTime(card.at)}`
            : `${fmtDay(card.at, now)} at ${fmtTime(card.at)}`;
      return {
        label: "Reminder",
        title: card.title,
        lines: when ? [when] : [],
        status: { set: "Set", done: "Done", cancelled: "Cancelled" }[card.state],
      };
    }
  }
}

/** A whole message as one sentence, for the live region and for transcripts. */
export function describe(m: Message, now: SimTime): string {
  switch (m.kind) {
    case "text":
      return m.text;
    case "photo":
      return m.alt;
    case "marker":
      return m.tone === "memory" ? `Remembered: ${m.text}` : m.text;
    case "card": {
      const s = summarize(m.card, now);
      return [`${s.label}: ${s.title}`, ...s.lines, ...(s.status ? [s.status] : [])].map((x) => x.replace(/[.\s]+$/, "")).join(". ") + ".";
    }
  }
}
