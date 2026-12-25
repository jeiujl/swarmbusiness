import { figuresIn } from "../../brief/place";
import { countWords, pick, plural, unstop } from "../../text";
import type { RetentionPass } from "../../types";
import { listOf, quote } from "../bio-auditor/tally";
import type { Draft, Reason } from "./edit";
import { figuresOf, type Script } from "./script";
import { secondsFor } from "./time";

/* ---------------------------- Next to each cut ------------------------- */

const two = (count: number) => (count === 2 ? "two" : count === 3 ? "three" : String(count));
const COUNTS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

/** Why a line changed, in the words an editor would use. `turn` counts how often this reason has come up. */
function explain(reason: Reason, draft: Draft, turn: number): string {
  const seconds = secondsFor(countWords(draft.before));
  const isCut = draft.texts.length === 0;
  const say = (...options: string[]) => pick(options, turn);
  switch (reason.kind) {
    case "greeting":
      if (!isCut) return "The hello can go. The line after it is the one worth hearing first.";
      return say(`${seconds} seconds of hello, right when people decide whether to stay.`, "Still saying hello.");
    case "announced":
      return isCut ? "It says what the video is about. The next line shows it." : "This announced the subject before saying anything about it. Now it says it.";
    case "named":
      return `${plural(countWords(draft.before), "word")} to name the subject. ${countWords(reason.topic)} will do.`;
    case "throat":
      if (!isCut) return "Part of this explained why you made the video. Nobody has asked yet.";
      return say(`${seconds} seconds on why you made this, and nothing has happened yet.`, "Still warming up. They came for what's next.", "This gets ready to start. You can just start.");
    case "reaction":
      return say("They've just heard it. Leave them to be impressed on their own.", "A comment on the line before, with nothing new in it.");
    case "goodbye":
      return say("This announces the ending. Ending is quicker.", "Once people hear a goodbye, they go.");
    case "asks": {
      if (isCut) return "A second thing to do means neither gets done.";
      const had = `${reason.asks > 1 ? `${COUNTS[reason.asks] ?? reason.asks} asks` : "An ask"}${reason.waves ? " and a goodbye" : ""}`;
      return `${had}. ${reason.isPlain ? "One ask is left, and it could end any video. The CTA Bridge can write one that couldn't." : "One ask is left."}`;
    }
    case "repeat":
      return `You've already said this: ${quote(reason.of, 64)}.`;
    case "abstract":
      return `Nobody can film ${reason.idea}. The rest of the script shows it.`;
    case "step":
      return "This only led up to the result, and the result comes first now.";
    case "moved-up":
      return say("Moved to the top.", "Goes with it.");
    case "opens-here":
      return `Opens on the result now. It was ${Math.round(reason.seconds)} seconds in.`;
    case "filler": {
      const words = listOf([...new Set(reason.words)].slice(0, 3).map((item) => quote(item, 40)));
      const isOne = reason.words.length === 1;
      return say(`${words} ${isOne ? "adds" : "add"} nothing you'd miss.`, `The line is stronger without ${words}.`, `Nobody will notice ${words} ${isOne ? "has" : "have"} gone.`);
    }
    case "aside":
      return `${quote(reason.words[0] ?? "", 40)} slows the line down, and the rest makes sense without it.`;
    case "split":
      if (reason.isStyle) return say(`You talk in short lines, so this is ${two(reason.into)} now.`, "Split, because you never talk in lines this long.");
      return say(
        `${reason.words} words is more than one breath, so it's ${two(reason.into)} sentences now.`,
        `Too much for one breath. Same words, ${two(reason.into)} breaths.`,
        "You'd run out of air halfway. It breaks where you'd breathe.",
      );
  }
}

export function explainAll(drafts: readonly Draft[]): string[] {
  const turns = new Map<string, number>();
  return drafts.map((draft) =>
    draft.reasons
      .slice(0, 2)
      .map((reason) => {
        const turn = turns.get(reason.kind) ?? 0;
        turns.set(reason.kind, turn + 1);
        return explain(reason, draft, turn);
      })
      .join(" "),
  );
}

/* ---------------------------- The summary ------------------------------ */

const GONE: readonly (readonly [readonly Reason["kind"][], string])[] = [
  [["greeting"], "the hello"],
  [["announced", "named", "throat"], "the wind-up"],
  [["repeat"], "the part you'd said twice"],
  [["filler", "aside", "reaction"], "the filler"],
  [["goodbye", "asks"], "the long goodbye"],
];

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What still needs the person who was there. */
function leftForYou(after: RetentionPass): string {
  const flagged = (id: string) => after.lines.filter((line) => line.issues.some((issue) => issue.id === id));
  const [late] = flagged("late-payoff");
  if (late) return `One for you: the first result still comes ${Math.round(late.startSecond)} seconds in. If you can say it in the first line, do.`;
  const ideas = flagged("abstract");
  if (ideas.length > 0) return `One for you: nobody can picture ${quote(unstop(ideas[0]!.text), 48)}. Swap in the thing itself.`;
  const [long] = flagged("long-line");
  return long ? `One for you: ${quote(long.text, 48)} is still a lot for one breath.` : "";
}

function changed(before: RetentionPass, after: RetentionPass, drafts: readonly Draft[]): string {
  const kinds = new Set(drafts.flatMap((draft) => draft.reasons.map((reason) => reason.kind)));
  const gone = GONE.filter(([some]) => some.some((kind) => kinds.has(kind))).map(([, name]) => name);
  const saved = before.seconds - after.seconds;
  const parts: string[] = [];
  if (saved < 3) {
    const count = drafts.filter((draft) => draft.reasons.length > 0).length;
    parts.push(`Tight already. ${count === 1 ? "One small change" : `${COUNTS[count] ?? count} small changes`}, and the rest is as you had it.`);
  } else {
    parts.push(`${Math.round(before.seconds)} seconds down to ${Math.round(after.seconds)}.`);
    if (gone.length > 0) parts.push(`${capital(listOf(gone))} ${gone.length === 1 ? "is" : "are"} gone.`);
  }
  if (kinds.has("opens-here")) {
    const opening = after.lines[0]!.text;
    const figure = figuresIn(opening)[0]?.text;
    parts.push(`It opens on ${figure && / /.test(figure) ? `the ${figure}` : quote(opening, 56)} now.`);
  }
  if (saved >= 3 && figuresOf(before.text).length > 0) parts.push("Every number is still in there.");
  return [...parts, leftForYou(after)].filter(Boolean).join(" ");
}

export function summarise(script: Script, before: RetentionPass, after: RetentionPass, drafts: readonly Draft[]): string {
  if (before.words === 0) return "Paste a script, and every line gets timed and checked.";
  if (!script.isEnglish) return "These checks only read English, so the script has been timed and left alone.";
  if (drafts.some((draft) => draft.reasons.length > 0)) return changed(before, after, drafts);
  const isAll = (id: string, share: number) => before.lines.filter((line) => line.issues.some((issue) => issue.id === id)).length >= before.lines.length * share;
  if (isAll("slow-open", 1)) return "There's only a hello here so far. Paste the rest of the script.";
  if (isAll("abstract", 0.5)) return "Nothing to cut, and nothing to film yet: it's all ideas. Pick one, and say what happened when you tried it.";
  return `Already tight: ${Math.round(before.seconds)} seconds, and nothing to cut. ${leftForYou(before) || "Film it."}`;
}
