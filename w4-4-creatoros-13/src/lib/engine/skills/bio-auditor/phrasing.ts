import { capitalize, countWords, stop } from "../../text";
import { beforeTheySpend, type Audience, type Material } from "./material";
import type { Piece } from "./pieces";

const said = (text: string, jobs: Piece["jobs"], worth: number, extra: Partial<Piece> = {}): Piece => ({ text: stop(capitalize(text)), jobs, worth, from: "voice", ...extra });
const gap = (text: string, jobs: Piece["jobs"], worth = 0): Piece => ({ text: stop(capitalize(text)), jobs, worth, from: "gap" });

/* ---------------------------- What you do --------------------------------- */

export function whatLines({ subject, isJob, count, audience, credential, crowd }: Material): Piece[] {
  const out: Piece[] = [];
  if (count) {
    const doing = `I ${count.does} ${count.things}`;
    const spend = beforeTheySpend(count);
    if (spend) out.push(said(`${doing} before you ${spend.verb}${spend.rest}`, ["what", "gain"], 26));
    if (spend?.verb === "pay" && audience?.yours) out.push(said(`${doing} before ${audience.yours} pays${spend.rest}`, ["what", "who", "gain"], 35));
    out.push(audience ? said(`${doing} for ${audience.who}`, ["what", "who"], 32) : said(doing, ["what"], 20));
  }
  if (subject && audience) out.push(said(`${subject} for ${audience.who}`, ["what", "who"], count ? 26 : 30));
  if (subject && credential && /^\d+ years? of (?!age)/i.test(credential) && /(?:help|advice|tips|support)$/i.test(subject)) {
    out.push(said(`${subject} from ${credential}`, ["what", "proof"], 34));
  }
  // "Women" needs narrowing. "Ambitious women" is a start.
  const theirCrowd = crowd && (countWords(crowd) > 1 ? crowd : `${crowd} [which ones, or when]`);
  if (subject && !audience && !count) out.push(gap(`${subject} for ${theirCrowd ?? (isJob ? "[who you see most]" : "[who it's for]")}`, ["what", "who"], 17));
  if (!subject && (audience || theirCrowd)) out.push(gap(`[what you do] for ${audience?.who ?? theirCrowd}`, ["what", "who"], 9));
  if (subject) out.push(said(subject, ["what"], countWords(subject) === 1 ? 6 : 15));
  return out;
}

/* ---------------------------- Who it's for -------------------------------- */

/** "You run a small business" to "Run a small business?" */
function asQuestion({ are }: Audience, subject: string | null, isFormal: boolean): string | null {
  if (!are) return null;
  if (/^you(?:'re| are) (?:a |an )?beginners?$/i.test(are)) return subject && countWords(subject) <= 3 ? `New to ${subject}?` : null;
  const state = /^you(?:'re| are) (.+)$/i.exec(are)?.[1];
  if (state) return isFormal ? `Are you ${state}?` : `${state}?`;
  const been = /^you have been (.+)$/i.exec(are)?.[1];
  if (been) return isFormal ? `Have you been ${been}?` : `Been ${been}?`;
  const act = /^you (?!have\b|can\b|will\b|don't\b|want\b)(.+)$/i.exec(are)?.[1];
  return act ? (isFormal ? `Do you ${act}?` : `${act}?`) : null;
}

const HOME_CROWD = /\b(?:famil|kids?|child|parent|mums?|moms?|dads?|toddler|bab(?:y|ies))/i;

export function whoLines({ audience, subject, home }: Material, isFormal: boolean): Piece[] {
  if (!audience) return [];
  const out: Piece[] = [];
  const question = asQuestion(audience, subject, isFormal);
  if (question) {
    const names = /^new to /i.test(question);
    out.push(said(question, names ? ["who", "what"] : ["who"], names ? 21 : 12));
    if (home && HOME_CROWD.test(audience.who)) out.push(said(`${capitalize(question)} Same. ${capitalize(home)}.`, ["who"], 13));
  }
  if (audience.are) out.push(said(`If ${audience.are}, start here`, ["who"], 9));
  out.push(said(`For ${audience.who}`, ["who"], 9));
  return out;
}

/* ---------------------------- Proof ---------------------------------------- */

export function proofLines({ count, credential, results, home }: Material): Piece[] {
  const out: Piece[] = [];
  if (count) {
    const isThis = /^this /i.test(count.when);
    out.push(said(count.whole, ["proof", "what"], 31));
    out.push(said(`${count.number} ${isThis ? `so far ${count.when}` : count.when || "so far"}`, ["proof"], 17, { needsThings: true }));
    if (isThis) out.push(said(`${count.number} ${count.when}`, ["proof"], 17, { needsThings: true }));
  }
  if (credential) out.push(said(credential, ["proof"], 16));
  for (const result of results) out.push(said(result, ["proof"], /\b(?:feeds|serves)\b/i.test(result) ? 14 : /\bsince\b/i.test(result) ? 13 : 12));
  if (home && out.length === 0) out.push(said(home, ["proof"], 4));
  return out;
}

/* ---------------------------- Their own lines ----------------------------- */

export function ownLines({ own, verdict, signOff }: Material): Piece[] {
  return [...own, ...(verdict ? [verdict] : []), ...(signOff ? [signOff] : [])].map((line) => said(line, ["own"], 3));
}

/* ---------------------------- Gaps only they can fill --------------------- */

/** Longest first: the fuller prompt is the more helpful one, when there's room for it. */
export const GAPS = {
  whatAndWho: [gap("I [what you do, in a few words] for [who it's for]", ["what", "who"]), gap("[what you do] for [who it's for]", ["what", "who"])],
  what: [gap("[what you do about it]", ["what"]), gap("[what you do, in a few words]", ["what"])],
  who: [gap("[the problem they'd type into search]?", ["who"])],
  /** Nobody types a problem into search to find a potter or a band. */
  fans: [gap("For [the people who'd love it most]", ["who"])],
  proof: [gap("[one number from your work, like how many or how long]", ["proof"]), gap("[how many you've made, taught or tested] so far", ["proof"]), gap("[one number from your work]", ["proof"])],
  own: [gap("[a line only you would say]", ["own"])],
} as const;
