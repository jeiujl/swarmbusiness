import type { Material } from "../../brief/material";
import { findSlots, fold } from "../../text";
import type { ReelBeat, ReelSeconds } from "../../types";
import { wordBudget } from "./arrange";
import { household, trackRecord } from "./lines";
import type { Opening } from "./opening";

/** What's worth a look before filming. Short, and only what's true of this script. */

const MISSING: readonly (readonly [keyof Pick<Material, "story" | "risk" | "advice" | "promise">, string])[] = [
  ["story", "what you did"],
  ["promise", "the claim you're testing"],
  ["risk", "why it matters to them"],
  ["advice", "what they should do"],
];

function list(items: readonly string[]): string {
  return items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

/** "She got eight in a row." Fine in the brief, but the viewer hasn't met her. */
function whoIsThis({ findings, story }: Material, opening: Opening): string | false {
  const who = /(?:^|[.!?,] |\band )(he|she)\b/i.exec(`${story ?? ""} ${findings.join(" ")}`.trim())?.[1]?.toLowerCase();
  const met = /\b(?:my|our|a) (?:client|friend|son|daughter|kid|husband|wife|partner|mum|mom|dad|boss|student|patient|customer|neighbour|neighbor)\b/i;
  if (!who || met.test(`${opening.options[0]} ${story ?? ""} ${findings.join(" ")}`)) return false;
  return `Say who "${who}" is the first time. Your brief doesn't, so the script can't.`;
}

export function writeNotes(m: Material, opening: Opening, beats: readonly ReelBeat[], seconds: number, target: ReelSeconds, words: number): string[] {
  const gaps = [...new Set(beats.flatMap((beat) => findSlots(beat.spoken).map((slot) => slot.token)))];
  const missing = [...(m.findings.length === 0 ? ["what happened"] : []), ...MISSING.filter(([key]) => !m[key]).map(([, label]) => label)];
  const isShort = words < wordBudget(target) * 0.85;
  const { eitherOr } = m.speaker;
  const callsIt = beats.some((beat) => beat.role === "verdict") && eitherOr && m.findings.length > 0;

  const spoken = beats.map((beat) => beat.spoken).join(" ");
  const remembered = [trackRecord(m), household(m)].find((fact) => !!fact && fold(spoken).includes(fold(fact)));

  return [
    gaps.length > 0 && `Fill in ${list(gaps)} before you film. Only you know ${gaps.length > 1 ? "those" : "that"}.`,
    isShort &&
      (missing.length > 0
        ? `This runs about ${Math.round(seconds)} seconds, not ${target}. Add ${list(missing.slice(0, 2))} to your brief and it fills out.`
        : `This runs about ${Math.round(seconds)} seconds, not ${target}, because that's all your brief has in it. Another thing that happened would fill it: a price, a quote, what went wrong first.`),
    callsIt && m.core && `Calling "${m.core}" ${eitherOr.no} is my reading of what you found. Change it if you'd call it differently.`,
    remembered && `"${remembered}" comes from an old transcript. Check it's still right.`,
    whoIsThis(m, opening),
    opening.shortened && "Your hook was longer than anyone can say in one go, so the script uses the start of it.",
    m.topic.shape === "loose" && "I couldn't make a sentence out of your topic. A few plain English words work best.",
  ].filter((note): note is string => !!note);
}
