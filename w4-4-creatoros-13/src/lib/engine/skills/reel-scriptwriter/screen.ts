import { bareName, figuresIn, fromFigure, trimTail } from "../../brief";
import { isTailStart } from "../../brief/ask";
import { labelFor, type Material } from "../../brief/material";
import { isVerb } from "../../brief/verbs";
import { ON_SCREEN_MAX_WORDS } from "../../rubrics";
import { capitalize, countWords, findSlots, fold } from "../../text";
import type { About, Scene } from "./lines";

/**
 * Words on the screen, for people watching on mute: a headline for the beat, not
 * a copy of the speech. Each beat offers a few, best first.
 */

type Maybe = string | null | undefined | false;

const bare = (text: string) => text.replace(/[.\s]+$/, "");
const asked = (text: string | null) => text && `${capitalize(text)}?`;

/** "11 of 30: the same tip" */
function tally({ findings, did }: Material): string | null {
  const match = /^(\S+) of them (were|was|are|had|got|came|went)? ?(.+)$/.exec(bare(findings.at(-1) ?? ""));
  if (!match) return null;
  const [, some = "", verb, rest = ""] = match;
  const total = figuresIn(`${findings.length > 1 ? findings[0] : ""} ${did.text}`).find((figure) => fold(figure.number) !== fold(some) && !/^one$/i.test(figure.number));
  if (!total) return null;
  const what = verb ? trimTail(rest, 3) : null;
  return what && countWords(what) <= 4 ? `${some} of ${total.number}: ${what}` : `${some} of ${total.text}`;
}

/** "Done in fifty minutes" from "It was done in fifty minutes", "Fixed with a school ruler" from "Somebody had fixed it with…". */
function result(finding: string | undefined): string | null {
  if (!finding) return null;
  const words = bare(finding).split(/,? and (?=(?:he|she|it|they|i|we|somebody|someone|the|my) )/i)[0]!.split(" ");
  const acted = words.findIndex((word, index) => index > 0 && isVerb(word, "participle") && /^(?:was|were|had|got|is|are)$/i.test(words[index - 1]!));
  const described = words.findIndex((word, index) => index > 0 && /^(?:was|were|is|are|got)$/i.test(words[index - 1]!));
  const from = acted > 0 ? acted : described;
  const said = from > 0 ? words.slice(from).join(" ").replace(/^(\S+) (?:it|them) /, "$1 ") : words.join(" ");
  const short = countWords(said) <= 6 ? said : trimTail(said, 6);
  return short && countWords(short) > 1 ? capitalize(short) : null;
}

/** The last piece or two of what they did: "Upside down, half an hour", "A butter knife, my nan's pliers". */
function method(text: string): string | null {
  const words = bare(text).split(/, (?:and )?then /)[0]!.split(" ");
  const pieces: string[][] = [[]];
  words.forEach((word, index) => {
    const starts = index > 1 && (isTailStart(word) || /^upside$/i.test(word)) && !/^upside$/i.test(words[index - 1]!);
    if (starts) pieces.push([]);
    pieces.at(-1)!.push(word);
  });
  const named = pieces
    .slice(1)
    .flatMap((piece) => piece.join(" ").replace(/^(?:for|in|on|at|with|from|over|into|under|through|during|around) /i, "").split(/ and (?=(?:a|an|the|my|your|some) )/))
    .filter((piece) => countWords(piece) <= 5);
  const last = named.slice(-2);
  if (last.length === 0) return null;
  const both = capitalize(last.join(", "));
  return last.length === 1 ? `The test: ${last[0]!}` : countWords(both) <= ON_SCREEN_MAX_WORDS ? both : `With ${last[0]!}`;
}

/** The few words of a warning that work on their own: "Your followers can tell", "Groggy the next morning". */
function sting(risk: string): Maybe[] {
  const words = bare(risk).split(" ");
  const clause = words.findIndex((word, index) => index > 2 && /^(?:when|if|because|before|until)$/i.test(word));
  const person = words.findIndex((word, index) => index > 1 && /^you$/i.test(word));
  const act = /^you (?:could|can|will|might|may|would) (?:be (?=\p{L}+ing\b))?(.+)$/iu.exec(bare(risk))?.[1];
  const nights = figuresIn(risk).length > 0 && words.length <= 9 ? words.slice(words.findIndex((word) => fold(word) === fold(figuresIn(risk)[0]!.number.split(" ")[0]!))).join(" ") : null;
  return [
    asked(fromFigure(risk, 4) && nights && countWords(nights) <= 6 ? nights : fromFigure(risk, 4)),
    act && asked(act.split(/ (?:to|so|because|and|for|in|on|at|with|like) /)[0]!),
    clause > 0 && words.slice(0, clause).join(" "),
    person > 0 && capitalize(words.slice(person + 1).join(" ")),
  ].filter((text) => text && countWords(text) > 1 && countWords(text) <= 6);
}

function claimScreens({ promise, trade, core, needed, name, isProduct }: Material): Maybe[] {
  return [
    trade && `${capitalize(trade.from)} = ${trade.to}?`,
    trade && asked(trade.to),
    needed && name && `${capitalize(bareName(name))}, no ${bareName(needed)}?`,
    promise && countWords(promise) <= 7 && `"${capitalize(promise)}"`,
    core && `"${capitalize(core)}"`,
    trade ? `The promise: ${trade.to}` : promise && (isProduct ? "The promise" : "What everyone says"),
  ];
}

/** "Before you book a viewing", "Lower yourself for five seconds": the end of the advice, which is the part people forget. */
function lastStep(advice: string | null): string | null {
  if (!advice) return null;
  const when = /\b((?:before|until|after|when) you .+)$/i.exec(advice)?.[1];
  const parts = advice.split(/, (?:and |but )?(?:then )?| and then | and /);
  const last = parts.length > 1 && isVerb(parts.at(-1)!.split(" ")[0]!, "base") ? parts.at(-1)! : null;
  const step = last ?? when ?? null;
  const short = step && (countWords(step) <= 6 ? step : trimTail(step, 6));
  return short && countWords(short) > 1 ? capitalize(short) : null;
}

const SAVING = ["Save it for next time", "Keep this handy", "Worth saving"];
const ASKING = ["Your turn", "Over to you", "What about yours?"];

function screensFor(about: About, { m, opening, take }: Scene): Maybe[] {
  const { findings, risk, audience, core, speaker, advice, name, did, topic } = m;
  const label = labelFor(m);
  const forThem = audience && countWords(audience) <= 6 && `For ${audience}`;
  const counted = findings.map((line) => fromFigure(line)).find(Boolean) ?? null;
  const found: Maybe[] = [tally(m), findings.length > 1 && result(findings.at(-1)), counted && capitalize(counted), result(findings[0]), findings.length > 1 && result(findings.at(-1))];
  const stings = sting(risk ?? "");

  switch (about) {
    case "hook": {
      const byStory = opening.told.found ? found : opening.told.claim ? claimScreens(m) : opening.told.stakes ? stings : opening.told.takeaway ? [lastStep(advice)] : [];
      const asTyped = topic.shape === "clause" && !topic.firstPerson ? (countWords(topic.text) <= ON_SCREEN_MAX_WORDS ? topic.text : trimTail(topic.text, ON_SCREEN_MAX_WORDS)) : null;
      return [...byStory, asTyped && capitalize(asTyped), label && `${capitalize(bareName(label))}${opening.asks ? "?" : ""}`, ...claimScreens(m), "Wait for it"];
    }
    case "claim":
      return claimScreens(m);
    case "did":
      return [method(did.text), fromFigure(did.text) && capitalize(fromFigure(did.text)!), label && `Testing: ${bareName(label)}`, "What I did"];
    case "found":
      return [...found, "The result"];
    case "stakes":
      return take === 1 ? [forThem, ...stings, "Why it matters"] : [...stings, forThem, "Why it matters"];
    case "verdict":
      return [...verdictScreens(m, core), counted && name && /\b(?:minutes?|hours?|days?|weeks?)\b/i.test(counted) && `${capitalize(bareName(name))}, ${counted}`, speaker.eitherOr ? "The verdict" : "Job done"];
    case "advice":
      return [lastStep(advice), "Try this"];
    case "ask":
      return [speaker.ask?.follows === "moment" && SAVING[take], speaker.ask?.follows === "question" && ASKING[take], forThem, "Tell me how it goes"];
  }
}

/** "30 posts: fact. One click: hype" */
function verdictScreens({ speaker, findings }: Material, core: string | null): Maybe[] {
  const pair = speaker.eitherOr;
  if (!pair || !core || countWords(core) > 3) return [];
  const held = figuresIn(findings[0] ?? "")[0]?.text ?? "";
  const quoted = capitalize(core);
  return [countWords(held) > 1 && !/ of /.test(held) && `${held}: ${pair.yes}. ${quoted}: ${pair.no}`, `${quoted}: ${pair.yes} or ${pair.no}?`];
}

/** A gap in the line is the headline: the creator knows what goes there. */
function gapIn(spoken: string): string | null {
  const gap = findSlots(spoken)[0]?.token;
  return gap && countWords(gap) <= ON_SCREEN_MAX_WORDS ? gap : null;
}

export function screenText(about: About, spoken: string, scene: Scene, used: ReadonlySet<string>): string {
  const { opener } = scene.m.speaker;
  const said = fold(spoken);
  const afterOpener = opener ? said.replace(fold(opener.text), "").trim() : said;
  const isFresh = (text: string) =>
    countWords(text) <= ON_SCREEN_MAX_WORDS && !used.has(fold(text)) && !said.startsWith(fold(text)) && !afterOpener.startsWith(fold(text));
  const options = [gapIn(spoken), ...screensFor(about, scene)].filter((text): text is string => !!text);
  return [...options, "Watch this bit", "Look closer", "Keep watching", "Nearly there"].find(isFresh) ?? "";
}
