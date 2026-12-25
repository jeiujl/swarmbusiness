import { asTopic, bareName, spellNumber } from "../../brief";
import { gist, sharesGist, type Material } from "../../brief/material";
import { isForeign } from "../../brief/shape";
import { alreadyOpens, openWith } from "../../brief/speaker";
import { capitalize, countWords, findSlots, fold, normalize, sentences, stop } from "../../text";
import { rankHooks } from "../hook-scorer";
import type { ReelInput } from "../../types";

/** The first beat: which hook, how the creator gets into it, and how much of the story it already gives away. */
export interface Opening {
  /** With the short line that lands it, when there is one, then without. */
  options: string[];
  told: { claim: boolean; did: boolean; found: boolean; stakes: boolean; takeaway: boolean };
  /** The thing has been named, so "it" is clear from here on. */
  named: boolean;
  asks: boolean;
  /** Every word that matters in it, so later beats don't say it again. */
  gist: ReadonlySet<string>;
  /** The creator picked a line longer than a hook, and only the start of it is used. */
  shortened: boolean;
}

const MAX_HOOK_WORDS = 26;
/** An opener that names the subject only fits in front of a short hook. */
const MAX_OPENED_WORDS = 20;
/** Already says "okay" or "so", so a second one in front would stutter. */
const ALREADY_OPEN = /^(?:okay|ok|so|listen|look|right|hey|hi|hello|well|and|but|psa|alright)\b/i;

/** Other alphabets end a sentence with marks of their own. */
const close = (text: string) => (/[\u3002\uFF01\uFF1F\u061F]$/.test(text) ? text : stop(text));

/** Code, stray brackets and 3,000 letters in a row can't be said out loud. */
export function isSayable(text: string): boolean {
  const withoutSlots = text.replace(/\[[^[\]]+\]/g, "");
  return countWords(text) > 0 && !/[<>{}|\\[\]]/.test(withoutSlots) && !text.split(" ").some((word) => word.length > 40);
}

function usable(hook: string | undefined): { text: string; shortened: boolean } | null {
  const text = normalize(hook ?? "").replace(/\n+/g, " ");
  if (!isSayable(text)) return null;
  if (countWords(text) <= MAX_HOOK_WORDS) return { text: close(text), shortened: false };
  const start = sentences(text).reduce((kept, item) => (countWords(`${kept} ${item.text}`) <= MAX_HOOK_WORDS ? `${kept} ${item.text}`.trim() : kept), "");
  return start ? { text: stop(start), shortened: true } : null;
}

/** Strongest drafted hook without a gap in it, or the strongest of all. */
function draftHook({ voice, brief, variant }: ReelInput): string {
  const { hooks } = rankHooks({ voice, brief, variant });
  return (hooks.find((hook) => findSlots(hook.text).length === 0) ?? hooks[0])?.text ?? "[your first line].";
}

function addOpener(text: string, { speaker, inside, topic }: Material): string {
  const { opener } = speaker;
  if (isForeign(text) || alreadyOpens(text, opener) || (opener?.follows === "clause" && ALREADY_OPEN.test(text))) return text;
  const first = sentences(text)[0]!.text;
  const lowered = inside(first) + text.slice(first.replace(/[.?!]+$/, "").length);
  if (!opener) return speaker.style === "run-on" && !/^\[|^so\b/i.test(text) ? `So ${lowered}` : text;
  const about = asTopic(topic);
  const opened = openWith(opener, opener.follows === "clause" ? lowered : text, about);
  const namesItTwice = opener.follows === "topic" && !!about && sharesGist(about, gist(text));
  if (opened && !namesItTwice && (opener.follows !== "topic" || countWords(opened) <= MAX_OPENED_WORDS)) return opened;
  // No room for the subject, or the hook names it anyway. Only the hello is left: "Hello my friends."
  const hello = /^(.+), [^,]+$/.exec(opener.text)?.[1];
  return hello ? `${stop(hello)} ${text}` : text;
}

const comparable = (text: string) =>
  fold(text)
    .replace(/^(\S+) of (?:them|those|these) /, "$1 ")
    .split(" ")
    .map((word) => spellNumber(word));

/** The hook stops at "the same tip". The brief goes on: "in a different hat". That's the line that lands it. */
function restOf(finding: string | undefined, hook: string): string | null {
  if (!finding) return null;
  const said = comparable(sentences(hook).at(-1)!.text);
  const whole = comparable(finding);
  const isStart = said.length >= 3 && said.length < whole.length && said.every((word, index) => word === whole[index]);
  const rest = finding.replace(/\.$/, "").split(" ").slice(-(whole.length - said.length));
  return isStart && rest.length >= 2 && rest.length <= 6 ? capitalize(rest.join(" ")) : null;
}

/** "One click." after "one click gives you a month of posts." */
function echoOf({ speaker, core }: Material, hook: string): string | null {
  if (!speaker.echoes || !core || countWords(core) > 3 || /^(?:you|i|we|it)\b/i.test(core) || /\?$/.test(hook)) return null;
  const last = fold(sentences(hook).at(-1)!.text);
  return last.includes(fold(core)) && countWords(last) > 5 ? capitalize(core) : null;
}

export function openReel(input: ReelInput, material: Material): Opening {
  const picked = usable(input.hook) ?? { text: draftHook(input), shortened: false };
  const hook = gist(picked.text);
  const told = {
    claim: (!!material.promise && sharesGist(material.promise, hook)) || (!!material.trade && sharesGist(material.trade.to, hook)),
    did: !!material.story && sharesGist(material.story, hook),
    found: material.findings.some((finding) => gist(finding).size > 1 && sharesGist(finding, hook)),
    stakes: !!material.risk && sharesGist(material.risk, hook),
    takeaway: !!material.advice && sharesGist(material.advice, hook),
  };
  const spoken = addOpener(picked.text, material);
  const landing = told.found && material.speaker.style !== "flowing" ? restOf(material.findings.at(-1), picked.text) : told.claim ? echoOf(material, picked.text) : null;
  return {
    options: landing ? [`${spoken} ${stop(landing)}`, spoken] : [spoken],
    told,
    named: !!material.name && sharesGist(bareName(material.name), hook),
    asks: /\?/.test(picked.text),
    gist: hook,
    shortened: picked.shortened,
  };
}
