/** What each step of a run is called before, while and after it happens, and what it found. */

import { isOpen, saySlot } from "@/lib/data/calendar";
import { firstName } from "@/lib/format";
import { sayChoices } from "@/lib/sim/slots";
import type { SimStepKey } from "@/lib/sim/types";
import type { Fact } from "@/lib/sim/understand/types";
import type { Scene } from "./scene";

export interface StepWords {
  /** Until the message has been read nobody can know how it ends, so it says what usually comes. */
  usually: string;
  /** "Page Kyle" */
  before: string;
  /** "Paging Kyle" */
  during: string;
  /** "Paged Kyle" */
  after: string;
  /** "With the message and the number to call" */
  found: string;
  isSkipped?: true;
}

type Words = Omit<StepWords, "usually">;

const say = (before: string, during: string, after: string, found: string): Words => ({
  before,
  during,
  after,
  found,
});
const skip = (before: string): Words => ({
  ...say(before, before, before, "Not needed"),
  isSkipped: true,
});

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** "Partner" is an ordinary word inside a sentence, "HVAC" is not. */
const midSentence = (text: string) => text.replace(/^[A-Z](?=[a-z])/, (letter) => letter.toLowerCase());

/** "Homeowner? Yes", "Roof age: 22 years" */
export function sayFact({ label, value }: Pick<Fact, "label" | "value">): string {
  return `${label}${label.endsWith("?") ? "" : ":"} ${value}`;
}

const CHECK_CALENDAR = "Check the calendar";
const ASK = "Ask what's missing";
const CONFIRM = "Confirm it";

function arrival({ kind, customer, now, topic, industry }: Scene, rang: number) {
  const { schedule, config } = industry;
  const file = topic.kind === "customer" ? `On file as a ${config.lexicon.customer}` : "New number";
  if (kind === "web_lead") {
    return {
      capture: say("Get the web form", "Getting the web form", "Got the web form", `From ${customer.name}`),
      identify: say(
        "Look up the number",
        "Looking up the number",
        "Looked up the number",
        `${file}. They ticked the box for texts.`,
      ),
      understand: say("Read it and write back", "Reading it and writing back", "Read it and wrote back", topic.need),
    };
  }
  const why = isOpen(schedule, now) ? "They called first." : "The office is closed, and the text says so.";
  return {
    capture: say(
      "Catch the missed call",
      "Catching the missed call",
      "Caught the missed call",
      `Rang ${rang} seconds and nobody could pick up`,
    ),
    identify: say("Text back", "Texting back", "Texted back", `${file}. ${why}`),
    understand: say("Understand the answer", "Reading the answer", "Understood the answer", topic.need),
  };
}

function asking({ kind, questions, facts }: Scene): Words {
  if (questions.length === 0) {
    return say(ASK, "Checking what's missing", "Nothing left to ask", "They said everything needed to book");
  }
  const answers = questions.map(({ label }) => [...facts.values()].find((fact) => fact.label === label)!);
  const found = answers.map(sayFact).join(". ");
  if (kind === "web_lead") return say(ASK, "Getting the answer", "Got the answer", found);
  const count = questions.length === 1 ? "one question" : "two questions";
  return say(ASK, `Asking ${count}`, `Asked ${count}`, found);
}

function ending(scene: Scene): Record<"qualify" | "calendar" | "book" | "confirm", Words> {
  const { kind, topic, booking, person, industry, now } = scene;
  const { schedule, config } = industry;
  const who = firstName(person?.name ?? "");

  if (booking) {
    const { openings, visit, startAt } = booking;
    const choices = capital(sayChoices(openings.slots, now, schedule, "en"));
    return {
      qualify: asking(scene),
      calendar: say(
        CHECK_CALENDAR,
        `Checking ${who}'s calendar`,
        `Checked ${who}'s calendar`,
        openings.fitsWish ? choices : `Nothing open when they asked. ${choices}.`,
      ),
      book: say(
        `Book the ${config.lexicon.booking}`,
        `Booking the ${config.lexicon.booking}`,
        `Booked ${saySlot(startAt, now, schedule)}`,
        `${visit.title} with ${who}, ${visit.minutes} minutes`,
      ),
      confirm: say(CONFIRM, "Confirming it", "Sent the confirmation", `On the board and on ${who}'s calendar`),
    };
  }

  const reason = topic.reason ?? "";
  if (person) {
    const wroteBack =
      topic.danger && topic.pages
        ? say("Tell them what to do now", "Telling them what to do now", "Told them what to do now", reason)
        : say("Write back", "Writing back", "Wrote back", reason);
    const withWhat = "With the message and the number to call";
    return {
      qualify:
        kind === "web_lead"
          ? say("Mark it for a person", "Marking it for a person", "Marked it for a person", reason)
          : wroteBack,
      calendar: say(
        "Find who takes it",
        "Finding who takes it",
        "Found who takes it",
        `${person.name}, ${midSentence(person.role)}`,
      ),
      book: topic.pages
        ? say(`Page ${who}`, `Paging ${who}`, `Paged ${who}`, withWhat)
        : say(`Tell ${who}`, `Telling ${who}`, `Told ${who}`, withWhat),
      confirm: say(
        "Put it in the inbox",
        "Putting it in the inbox",
        "Put it in the inbox",
        "It stays under Needs you until somebody answers",
      ),
    };
  }

  const isLead = (topic.kind ?? "lead") === "lead";
  const answered = isLead
    ? say("Say no politely", "Saying no politely", "Said no politely", reason)
    : say("Write back", "Writing back", "Wrote back", reason);
  return {
    qualify:
      kind === "web_lead"
        ? say("Note the reason", "Noting the reason", "Noted the reason", reason)
        : topic.id === "opt-out"
          ? say("Stop the texts", "Stopping the texts", "Stopped the texts", reason)
          : answered,
    calendar: skip(CHECK_CALENDAR),
    book: skip(`Book the ${config.lexicon.booking}`),
    confirm: say(
      "File it",
      "Filing it",
      "Filed it",
      isLead
        ? `On the board under ${config.stageLabels.lost}, with the reason`
        : "Under Not a lead, so it stays off the board",
    ),
  };
}

export function stepWords(scene: Scene, rang: number): Record<SimStepKey, StepWords> {
  const start = arrival(scene, rang);
  const end = ending(scene);
  const usually = {
    qualify: ASK,
    calendar: CHECK_CALENDAR,
    book: `Book the ${scene.industry.config.lexicon.booking}`,
    confirm: CONFIRM,
  };
  return {
    capture: { ...start.capture, usually: start.capture.before },
    identify: { ...start.identify, usually: start.identify.before },
    understand: { ...start.understand, usually: start.understand.before },
    qualify: { ...end.qualify, usually: usually.qualify },
    calendar: { ...end.calendar, usually: usually.calendar },
    book: { ...end.book, usually: usually.book },
    confirm: { ...end.confirm, usually: usually.confirm },
  };
}
