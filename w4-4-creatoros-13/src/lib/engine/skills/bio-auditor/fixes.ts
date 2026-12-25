import { BIO_MAX_CHARS } from "../../rubrics";
import { countChars, findSlots } from "../../text";
import type { BioFix, Score, ScoreCheck, ScoreLine } from "../../types";
import type { Draft } from "./choose";
import type { Job } from "./pieces";
import type { BioRead } from "./reading";
import { listOf, quote } from "./tally";

/** The check that lost the most, since that's the one worth fixing first. */
const worstOf = ({ checks }: ScoreLine): ScoreCheck => checks.reduce((worst, check) => (check.max - check.earned > worst.max - worst.earned ? check : worst));

/** Hands out lines from the drafts to quote, and never the same one twice. The plainest first, unless a fuller one says it better. */
function quoter(drafts: readonly Draft[]) {
  const used = new Set<string>();
  return (job: Job, isFuller = false): string | null => {
    const found = drafts
      .flatMap(({ body }) => body.pieces)
      .filter((piece) => piece.jobs.includes(job) && piece.from === "voice" && !used.has(piece.text))
      .sort((a, b) => (isFuller ? b.jobs.length - a.jobs.length : a.jobs.length - b.jobs.length))[0];
    if (!found) return null;
    used.add(found.text);
    return `"${found.text}"`;
  };
}

function clearer(check: ScoreCheck, read: BioRead, say: ReturnType<typeof quoter>): string {
  if (check.id === "fits") return countChars(read.input.bio) > BIO_MAX_CHARS ? `Cut it to ${BIO_MAX_CHARS} characters. These versions keep the parts that matter.` : "Use the space: who it's for, one number, one thing to do.";
  if (check.id === "scannable") return "Give each thought its own line, with one emoji at most.";
  const cuts = read.filler.slice(0, 2).map((item) => quote(item.text, 34));
  const what = say("what");
  const open = what ? `Open on what you do: ${what}` : "Open on what you do.";
  return cuts.length > 0 ? `Cut ${listOf(cuts)}. ${open}` : open;
}

/** How to put a line right, in words the creator can use as they are. */
function howTo(line: string, check: ScoreCheck, read: BioRead, best: Draft, say: ReturnType<typeof quoter>): string {
  switch (line) {
    case "clarity":
      return clearer(check, read, say);
    case "niche": {
      const what = say("what", true);
      return what ? `Say which part of it is yours: ${what}` : "Put who it's for next to the subject. That's what makes it yours.";
    }
    case "proof": {
      const proof = say("proof");
      return proof ? `Use what you've already done: ${proof}` : "Add one number about work you've done.";
    }
    case "audience": {
      const who = say("who");
      return who ? `Name them, so they know it's them: ${who}` : "Say who it's for, near the top.";
    }
    case "cta":
      return best.ask ? `Give every visitor one thing to do: "${best.ask.text}"` : "End on one thing to do.";
    default: {
      const keyword = best.bio.displayName.split("|")[1]?.trim();
      return keyword && best.bio.displayName !== read.input.displayName ? `Put "${keyword}" next to your name. Instagram searches that field.` : "Use the plain words people would type into search.";
    }
  }
}

const SLOTS: Readonly<Record<string, { job: Job; label: RegExp }>> = {
  clarity: { job: "what", label: /what you/ },
  niche: { job: "what", label: /what you|which ones/ },
  proof: { job: "proof", label: /./ },
  audience: { job: "who", label: /who|people|problem|which ones/ },
};

/** The gap in the best version that this line is waiting for. */
function gapFor(line: string, { body, ask, bio }: Draft): string | null {
  if (line === "keywords") return findSlots(bio.displayName).at(-1)?.token ?? null;
  if (line === "cta") return findSlots(ask?.text ?? "")[0]?.token ?? null;
  const slot = SLOTS[line];
  const text = body.pieces.filter((piece) => piece.from === "gap" && slot && piece.jobs.includes(slot.job)).map((piece) => piece.text).join(" ");
  return findSlots(text).find((item) => slot?.label.test(item.label))?.token ?? null;
}

/**
 * What to change and what it's worth, biggest gain first. A line that waits
 * for a fact only the creator has can come with a gain of 0, because an empty
 * slot earns nothing until it's filled.
 */
export function findFixes(read: BioRead, before: Score, drafts: readonly Draft[]): BioFix[] {
  const [best] = drafts;
  if (!best) return [];
  const say = quoter(drafts);
  return before.lines
    .map((line, at) => ({ line, after: best.score.lines[at]!, gain: Math.max(0, best.score.lines[at]!.earned - line.earned) }))
    .sort((a, b) => b.gain - a.gain)
    .flatMap(({ line, after, gain }): BioFix[] => {
      const left = line.max - after.earned;
      const gap = left > 0 ? gapFor(line.id, best) : null;
      if (gain === 0 && !gap) return [];
      const check = worstOf(line);
      const fix = gap ? `Only you can fill in ${gap}. It's worth up to ${left}${gain > 0 ? " more" : ""}.` : howTo(line.id, check, read, best, say);
      return [{ line: line.id, problem: check.note, fix, gain }];
    });
}
