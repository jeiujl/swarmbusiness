import { decapitalize, stop, unstop } from "../../text";
import * as asks from "./lines/asks";
import { aboutToDo, mentions } from "./details";
import { fillLines, poolOf, type Details, type Lines, type Manner } from "./manner";
import { readQuestion, type Question } from "./questions";
import { aboutOf, amountIn, measureIn, onlyNameIn, optionIn, reasonIn, ruleIn, verdictsIn, type Reel, type ReelAnswer } from "./reel";
import type { Situation, Plan } from "./write";

/** Answers a question from the reel when the reel says, and leaves a gap when only the creator knows. */

/* ---------------------------- Asking the reel -------------------------- */

function searchReel(reel: Reel, question: Question): ReelAnswer | null {
  const { kind, text, noun } = question;
  if (kind === "duration" || kind === "temperature" || kind === "frequency" || kind === "cost") return measureIn(reel, kind, text);
  if (kind === "amount") return noun ? amountIn(reel, noun) : null;
  if (kind === "why" || kind === "trouble") return reasonIn(reel, text);
  if (kind === "works" || kind === "verdict" || kind === "yourself") return ruleIn(reel, text);
  if (kind === "either") return optionIn(reel, question.slot.slice(1, -1));
  if (kind === "name") {
    const name = onlyNameIn(reel);
    return name ? { text: stop(`It was ${name}`), line: name, sure: true } : null;
  }
  return null;
}

const SAYS_NO_TOPIC = /^(?:#.*|worth|nah|recommend|buy|pay|legit|overrated|scam|bother|upgrade|catch|better|actual|price)$/;

type Fit = "names it" | "points at it" | "no";

/** "So is it worth it?" has no subject of its own, so it can only mean the reel. */
function fitWith(reel: Reel | null, text: string): Fit {
  if (!reel) return "no";
  const about = [...aboutOf(text)].filter((item) => !SAYS_NO_TOPIC.test(item));
  if (about.length === 0) return "points at it";
  return about.some((item) => reel.about.has(item)) ? "names it" : "no";
}

/* ---------------------------- Around the answer ------------------------ */

const SOMETHING_USED = /^(?:app|tool|software|camera|lens|mic|microphone|pan|tray|oven|machine|mixer|blender|printer|knife|template|filter|preset|plugin)$/;
const LEFT_OUT_OF_THE_REEL = new Set(["name", "place", "cost", "duration", "temperature", "amount", "frequency"]);

/** What else to say, judging by how they asked. The best one first. */
function touchesFor({ message, reel, reading, manner, source, advice: told }: Situation, question: Question, fit: Fit): string[] {
  const asked = aboutOf(question.text);
  // "Do I have to use parmesan?" can't be followed by "either way, grate some parmesan over it".
  const answersItself = told !== null && [...aboutOf(told)].some((item) => asked.has(item));
  const advice = fit === "names it" && !answersItself ? told : null;
  const details: Details = { doing: aboutToDo(message), advice, adviceLower: advice && decapitalize(advice) };
  const said = (lines: Lines) => fillLines(lines[manner], details);
  const shouted = message.typed.length > 12 && message.typed === message.typed.toUpperCase();
  const yesOrNo = question.kind === "works" || question.kind === "yourself" || question.kind === "verdict";
  return [
    details.doing ? said(asks.ASKED_FIRST) : [],
    mentions(message, /\b(?:dumb|stupid|silly) question\b/) ? said(asks.CALLED_IT_DUMB) : [],
    mentions(message, /\bdon't mind me asking\b/) ? said(asks.HOPED_NOT_TO_PRY) : [],
    shouted ? said(asks.ASKED_LOUDLY) : [],
    reading.also.includes("praise") ? said(asks.ASKED_NICELY) : [],
    yesOrNo ? said(asks.EITHER_WAY) : [],
    source === "reel" && reel && LEFT_OUT_OF_THE_REEL.has(question.kind) ? said(asks.LEFT_IT_OUT) : [],
  ].flat();
}

const BANK: Readonly<Record<Question["kind"], Lines>> = {
  name: asks.NAMES_IT,
  place: asks.SAYS_WHERE,
  cost: asks.SAYS_COST,
  duration: asks.SAYS_HOW_MUCH,
  temperature: asks.SAYS_HOW_MUCH,
  frequency: asks.SAYS_HOW_MUCH,
  amount: asks.SAYS_HOW_MUCH,
  works: asks.SAYS_IF,
  yourself: asks.SAYS_IF_THEY_DO,
  either: asks.SAYS_WHICH,
  verdict: asks.GIVES_A_VERDICT,
  trouble: asks.WORKS_OUT_WHY,
  personal: asks.KEEPS_IT_PERSONAL,
  link: asks.WANTS_THE_THING,
  unclear: asks.ASKS_WHICH_BIT,
  why: asks.EXPLAINS,
  how: asks.EXPLAINS,
  open: asks.EXPLAINS,
};

function grammarOf({ noun, plural, past, kind }: Question, manner: Manner): Details {
  const now = manner === "formal" ? { it: "it is", they: "they are" } : { it: "it's", they: "they're" };
  const it = plural ? (past ? "they were" : now.they) : past ? "it was" : now.it;
  const the = noun && `the ${noun}`;
  return {
    it,
    is: plural ? (past && kind !== "place" ? "were" : "are") : past && kind !== "place" ? "was" : "is",
    the,
    thing: the,
    tool: noun && SOMETHING_USED.test(noun.split(" ").at(-1)!) ? the : null,
    fromIt: plural ? now.they : now.it,
    stuff: kind === "link" ? (noun ? `the ${noun}` : "the link") : null,
  };
}

/* ---------------------------- Verdicts --------------------------------- */

function verdictFrom(reel: Reel | null, { eitherOr }: Situation["speaker"]): Details {
  const verdicts = reel ? verdictsIn(reel) : [];
  const good = verdicts.find((item) => item.good);
  const bad = verdicts.find((item) => !item.good);
  if (!good || !bad) return {};
  return {
    good: stop(good.line.replace(/^(?:so|and|but),? /i, "")),
    bad: stop(bad.line.replace(/^(?:so|and|but),? /i, "")),
    goodPart: good.subject,
    badPart: bad.subject,
    yes: eitherOr?.yes,
    no: eitherOr?.no,
  };
}

/* ---------------------------- Putting it together ---------------------- */

export function planAnswer(situation: Situation): Plan {
  const { message, reel, manner, speaker, author, source } = situation;
  if (message.language) {
    const slot = `[your answer to ${author || "this comment"}]`;
    return {
      pool: poolOf(manner, { slot, language: message.language }, asks.ANSWERS_IN_ENGLISH),
      note: `They asked in ${message.language}. Check what they want with a translator you trust, then fill in the gap.`,
    };
  }

  const question = readQuestion(message, author);
  if (question.kind === "unclear") {
    return { pool: poolOf(manner, {}, asks.ASKS_WHICH_BIT), note: "There isn't enough here to answer, so the reply asks which part they mean." };
  }
  const fit = fitWith(reel, message.tidy);
  const found = reel && fit !== "no" ? searchReel(reel, question) : null;
  if (found?.sure) {
    const landing = speaker.landings.at(-1)?.text;
    const details = { answer: found.text, answerLower: decapitalize(found.text), landing: landing && stop(landing) };
    return { pool: { ...poolOf(manner, details, asks.ANSWERED), fact: found.text }, note: `${source === "reel" ? "Answered from the reel" : "From your own transcripts"}: "${found.line}"` };
  }

  const verdict = question.kind === "verdict" && fit !== "no" ? verdictFrom(reel, speaker) : {};
  const [touch, touch2] = touchesFor(situation, question, fit);
  const details: Details = {
    ...grammarOf(question, manner),
    ...verdict,
    slot: question.slot,
    part: question.part,
    state: question.kind === "trouble" ? question.part : null,
    touch,
    touch2: touch2 ?? touch,
  };
  const pool = poolOf(manner, details, BANK[question.kind]);
  return { pool, note: noteFor(question, { reel: source === "reel" ? reel : null, found, usesVerdict: "good" in verdict, slot: question.slot }) };
}

function noteFor(
  { kind }: Question,
  { reel, found, usesVerdict, slot }: { reel: Reel | null; found: ReelAnswer | null; usesVerdict: boolean; slot: string },
): string {
  if (usesVerdict) return "This repeats what you concluded in the reel, so nothing new is claimed.";
  if (kind === "personal") return "You don't owe anyone a personal answer. The other version keeps it private.";
  if (found) return `The closest thing you've said is "${unstop(found.line)}". If that answers it, use it.`;
  if (kind === "link") return `Decide if you want to share it before you fill in ${slot}.`;
  if (kind === "trouble") return "Only guess if you've seen it happen. Otherwise ask them for a photo or more detail.";
  return reel ? `The reel doesn't say, so ${slot} is yours to fill in.` : `Only you know this one. Fill in ${slot} first.`;
}
