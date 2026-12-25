import { readSpeaker } from "../brief/speaker";
import { draftId } from "../text";
import type { CtaInput, CtaReport, VoiceProfile } from "../types";
import { chooseTake, type Idea } from "./cta/choose";
import { findDetails } from "./cta/details";
import { carryingLines } from "./cta/lines";
import { readOffer } from "./cta/offer";
import { scorerFor } from "./cta/score";
import { fillGap, writeLines, type Context } from "./cta/write";
import { editForRetention } from "./retention";
import { endingStart } from "./retention/issues";
import { bare, readScript } from "./retention/script";
import type { Speech } from "./retention/trim";

/** Below this an ask isn't growing out of anything. */
const BOLTED_BELOW = 60;
const OPTIONS = 3;
const ANYBODY: Speech = { isPunctuated: true, isOwnPhrase: () => false };

/** Everything before the script starts saying goodbye, and everything after. */
function splitEnding(lines: readonly string[]): { body: string[]; ending: string } {
  const from = endingStart(lines, ANYBODY);
  return { body: lines.slice(0, from), ending: lines.slice(from).join(" ") };
}

/** "Tell me what you'd throw in" is how this creator always signs off, so it isn't bolted on. */
const isTheirs = (ending: string, voice: VoiceProfile) =>
  voice.phrases.some((phrase) => phrase.role === "closer" && `${bare(ending)} `.startsWith(`${bare(phrase.text)} `));

export function buildCtas({ voice, content, goal, offer: rawOffer, variant = 0 }: CtaInput): CtaReport {
  const { body, ending } = splitEnding(readScript(content, voice).lines.map((line) => line.text));
  const about = body.join(" ");
  const endingScore = ending ? scorerFor(about, voice)(ending) : null;

  const { details } = findDetails(body, voice);
  const audience = details.find((detail) => detail.kind === "identity")?.are ?? null;
  const context: Context = { speaker: readSpeaker(voice), offer: readOffer(rawOffer, goal), audience };
  const ideas = details.flatMap((detail): Idea[] =>
    writeLines(goal, detail, context).map((line) => ({ ...line, kind: detail.kind, anchor: detail.anchor })),
  );
  // The tightened script has the short lines that a long sentence was hiding.
  const tight = splitEnding(editForRetention({ script: content, voice }).after.lines.map((line) => line.text)).body;
  const chosen = chooseTake(ideas, {
    lines: carryingLines(tight, context.speaker),
    score: scorerFor(about, voice, context.offer.text),
    voice,
    size: OPTIONS,
    take: variant,
    spare: { ...fillGap(goal, context), kind: "gap", anchor: "" },
    hasContent: body.length > 0,
  });

  return {
    bolted: endingScore && endingScore.total < BOLTED_BELOW && !isTheirs(ending, voice) ? { text: ending, score: endingScore } : null,
    options: chosen.map(({ bridge, ask, full, anchor, why, score }) => ({ id: draftId(`cta:${goal}`, full), bridge, ask, full, anchor, why, score })),
  };
}
