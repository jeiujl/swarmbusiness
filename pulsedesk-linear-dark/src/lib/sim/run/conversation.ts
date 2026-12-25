/**
 * The texts of a run, in both languages.
 *
 * {business}, {agent}, {owner}, {city} and {phone} stay tokens, like everywhere else,
 * so a prospect's name still rewrites them. Everything about this one customer is
 * filled in here.
 */

import { isOpen, sayPick, saySlotInFull, startsOn } from "@/lib/data/calendar";
import { fill } from "@/lib/fill";
import { clock, firstName } from "@/lib/format";
import { nextOpening, sayChoices, sayTaken } from "@/lib/sim/slots";
import type { SimStepKey } from "@/lib/sim/types";
import { HELLO, HOW_TO_STOP, SIGNATURE } from "@/lib/sim/understand/everyone";
import type { Language } from "@/lib/sim/understand/language";
import { type Say, say } from "@/lib/sim/understand/types";
import type { Scene } from "./scene";

export interface Line {
  from: "customer" | "ai";
  body: string;
  /** Sent during this step... */
  step: SimStepKey;
  /** ...this far into it, from 0 to 1. */
  at: number;
}

const GOT_NOTE = say("I got your note about {about}.", "Recibí su mensaje sobre {about}.");
const CHECKING = say("I'm checking the calendar now.", "Estoy revisando la agenda.");
const GOODBYE = say("ok, thank you", "ok, muchas gracias");

/** They asked for silence, so the last text is not the place for more instructions. */
const ENDS_THE_TEXTS = new Set(["opt-out", "wrong-number"]);

const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(" ");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Everybody goes on typing the way they started. */
function voiceOf(words: string): (text: string) => string {
  return /\p{Lu}/u.test(words) ? capital : (text) => text.toLowerCase();
}

/** "Mon to Fri 8 AM to 5 PM", or "lunes a viernes 8 AM a 5 PM". */
function sayHours(hoursLabel: string, language: Language): string {
  const hours = hoursLabel.replace(/^office open /i, "");
  if (language === "en") return hours;
  const spanish: Record<string, string> = {
    Mon: "lunes",
    Tue: "martes",
    Wed: "miércoles",
    Thu: "jueves",
    Fri: "viernes",
    Sat: "sábado",
    Sun: "domingo",
    to: "a",
    "by phone": "por teléfono",
  };
  return hours.replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|to|by phone)\b/g, (word) => spanish[word]);
}

/** When a person rings back: soon, or once somebody is in. */
function sayCallBack({ now, industry: { schedule } }: Scene, language: Language): string {
  if (isOpen(schedule, now)) return language === "es" ? "en un momento" : "shortly";
  const opens = nextOpening(schedule, now);
  const day = sayPick(opens, now, language);
  return language === "es"
    ? `cuando abramos ${day} a las ${new Date(opens).getHours()} de la mañana`
    : `when we open ${day} at ${clock(opens).replace(":00", "")}`;
}

/** What still has to be known before somebody can come: a name, and where to go. */
function missingFor({ kind, understanding, industry }: Scene) {
  return {
    name: kind === "missed_call" && understanding.name === undefined,
    street: industry.premises === undefined && understanding.road === undefined,
  };
}

function closingQuestion(scene: Scene): Say {
  const needs = missingFor(scene);
  const [en, es] =
    scene.booking?.openings.slots.length === 1
      ? ["Does that work", "¿Le queda bien"]
      : ["Which is better", "¿Cuál le queda mejor"];
  if (needs.name && needs.street) {
    return say(`${en}, and what's the name and address?`, `${es}, y me da su nombre y la dirección?`);
  }
  if (needs.name) {
    return say(`${en}, and what name should I put down?`, `${es}, y a qué nombre la pongo?`);
  }
  if (needs.street) return say(`${en}, and what's the address?`, `${es}, y cuál es la dirección?`);
  return say(`${en}?`, `${es}?`);
}

/** Said before the two times when neither is the one they asked for. */
function notThen({ booking, understanding: { wish }, now, industry: { schedule } }: Scene): Say | false {
  if (!booking || booking.openings.fitsWish) return false;
  if (wish?.inDays !== undefined) {
    const today = new Date(now);
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + wish.inDays);
    if (startsOn(schedule, day, booking.visit.minutes).length === 0) {
      const at = day.getTime();
      return say(`We're closed ${sayPick(at, now)}.`, `Cerramos ${sayPick(at, now, "es")}.`);
    }
  }
  return say("That time isn't open.", "Esa hora no está libre.");
}

/** Their answer to the two times. */
function pick(scene: Scene, language: Language): string {
  const { booking, customer, now, industry } = scene;
  if (!booking) return "";
  const { openings, startAt } = booking;
  const needs = missingFor(scene);
  const taken = sayTaken(openings.slots, startAt, now, industry.schedule, language);
  const works = capital(language === "es" ? `${taken} está bien.` : `${taken} works.`);
  const { name, street } = customer;
  if (!needs.street) return join(works, needs.name && name);
  if (!needs.name) return join(works, street);
  return join(works, `${name}, ${street.charAt(0).toLowerCase()}${street.slice(1)}`);
}

export function conversation(scene: Scene): Line[] {
  const { kind, now, industry, trade, business, words, understanding, topic } = scene;
  const { customer, questions, booking, person } = scene;
  const { language, asksPrice } = understanding;
  const { config, schedule } = industry;
  const isForm = kind === "web_lead";
  const voice = voiceOf(words);

  const name = person?.name ?? "";
  const who = name === business.ownerName ? "{owner}" : firstName(name);
  const tokens: Record<string, string> = {
    first: firstName(customer.name),
    about: topic.about?.[language] ?? "",
    place: understanding.city ?? "",
    hours: sayHours(business.hoursLabel, language),
    when: sayCallBack(scene, language),
    who,
    whoFull: name,
    expert: who,
    expertFull: name,
    offer: booking ? sayChoices(booking.openings.slots, now, schedule, language) : "",
    which: closingQuestion(scene)[language],
  };
  const ai = (step: SimStepKey, at: number, ...parts: (Say | false | undefined)[]): Line => ({
    from: "ai",
    step,
    at,
    body: fill(join(...parts.map((part) => part && part[language])), tokens),
  });
  const customerLine = (step: SimStepKey, at: number, body: string): Line => ({
    from: "customer",
    step,
    at,
    body,
  });

  const hello = trade.hello ?? HELLO;
  const reply = topic.reply;
  const price = asksPrice && (topic.price ?? trade.price);
  const lines: Line[] = [];

  /* How it starts. A form says what they need, so the first text can already be about that. */
  if (isForm) {
    lines.push(customerLine("capture", 0, words));
    const stop = !ENDS_THE_TEXTS.has(topic.id) && HOW_TO_STOP;
    if (booking) {
      const next = questions.length === 0 ? CHECKING : !price && questions[0].ask;
      lines.push(ai("understand", 1, hello, topic.about && GOT_NOTE, price, next, stop));
    } else if (topic.danger) {
      lines.push(ai("understand", 1, reply, trade.signature ?? SIGNATURE, stop));
    } else {
      const saysWhoItIs = topic.id === "opt-out" || reply?.en.includes("{agent}");
      lines.push(ai("understand", 1, !saysWhoItIs && hello, reply, stop));
    }
  } else {
    const { missedCall, afterHours } = config.scripts.ai;
    const body = isOpen(schedule, now) ? missedCall : afterHours;
    lines.push({ from: "ai", step: "identify", at: 1, body });
    lines.push(customerLine("understand", 0.16, words));
    if (!booking) lines.push(ai("qualify", 1, reply));
  }

  if (!booking) {
    if (topic.outcome === "declined" && (topic.kind ?? "lead") === "lead") {
      lines.push(customerLine(isForm ? "qualify" : "confirm", 0.3, voice(GOODBYE[language])));
    }
    return lines;
  }

  /* The questions, one at a time. */
  questions.forEach(({ ask, answer }, i) => {
    const from = i / questions.length;
    const share = 1 / questions.length;
    const isFirst = i === 0;
    const opens = isFirst && !isForm;
    /* A price is an answer, so it gets a text of its own before the question. */
    if (opens && price) lines.push(ai("qualify", share * 0.24, trade.thanks, price));
    if (!isForm || !isFirst || price) {
      lines.push(ai("qualify", from + share * 0.42, opens && !price && trade.thanks, ask));
    }
    lines.push(customerLine("qualify", from + share * 0.7, voice(answer.says[language])));
  });

  /* Two times, their pick, and the confirmation. */
  const isFirstReply = !isForm && questions.length === 0;
  lines.push(
    ai(
      "calendar",
      1,
      isFirstReply && trade.thanks,
      isFirstReply && price,
      notThen(scene),
      booking.visit.offer,
    ),
  );
  lines.push(customerLine("book", 0.25, voice(pick(scene, language))));
  const slot = saySlotInFull(booking.startAt, booking.visit.minutes, schedule, language);
  const confirmation =
    language === "es" ? trade.confirmationInSpanish : config.scripts.ai.booking;
  lines.push({ from: "ai", step: "confirm", at: 1, body: fill(confirmation, { slot }) });
  return lines;
}
