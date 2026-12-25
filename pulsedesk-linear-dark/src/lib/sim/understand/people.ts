import type { Span } from "./text";

/** Words that can follow "this is" or "I'm" and are not anybody's name. */
const NOT_A_NAME = new Set(
  `a about actually after again all already also am an and another any anyone are around as asap at
  available back because been before being best better black broken brown but by call called calling
  can cant car care christmas cold coming completely concerned covered cracked customer day days dead
  desperate disabled doctor doing done down driving easter emergency even evening ever excellent
  facebook fall fine first for found free freezing from full getting give going gone good google great
  green had half happy hard has have having he hello help her here hi him his home hopeful hot house how
  hurt i if important in inside insurance interested is it its just late leaking left like listed
  living located long looking lost made may maybe me missing monday month more morning moving much my
  near necessary need new nice night no nobody normal not nothing now of off office ok okay old on
  one only open or our out over owner paint part please possible pretty probably problem
  quick quite raining really regarding renting right roof roofing running sagging scared self she shut
  sick simple since so some somebody someone something soon sorry still stopped stuck summer sunday
  super supposed sure taking terrible that the their them there they this through to today tomorrow
  too totaled toyota trying two under unsafe until up upset urgent very waiting want warm was
  water way we weird well were wet what when where which who why will winter with without wondering
  worse wrong yes yesterday you your
  mon tue tues wed weds thu thur thurs fri sat sun tuesday wednesday thursday friday saturday january february march april june july august september
  october november december
  im ive ill its thats whats wheres theres youre were theyre dont doesnt didnt isnt arent wasnt wont
  cannot couldnt shouldnt lets
  ac accident auto bite body botox bumper car carpet chemical cleaning collision crash damage dent
  dental dog door emergency estimate filler floor fender furnace gas gutter gutters hail hair heat
  heater hit injury laser leak lip medical move personal quote rear repair request service shingle
  shingles slip storm strip system truck window windows work
  honda ford chevy nissan state farm geico progressive allstate
  american african asian hispanic latina latino mexican indian white native english spanish
  el la los las un una mi muy para por que en de del con nuevo nueva urgente`.split(/\s+/),
);

const WORD = String.raw`\p{L}[\p{L}\p{M}'’-]+`;
const FULL_NAME = `${WORD}(?:\\s+${WORD}){0,2}`;
/** Street words that turn a name into an address: "it's Kennedy Blvd". */
const STREET = /^(?:st|street|ave|avenue|blvd|rd|road|dr|drive|ln|lane|pkwy|hwy|way|ct|creek|park)$/i;

/** Told outright, so even "my name is walter jernigan" counts. */
const TOLD = new RegExp(
  `(?:my name is|my names|my name's|name is|me llamo|mi nombre es)\\s+(${FULL_NAME})`,
  "iu",
);
/** "This is Denise Broussard over in...", "Hi I'm Dana,": only with a capital letter. */
const SAID = new RegExp(
  `(?:^|[\\s,.!¡-])(?:this is|it's|it’s|its|it is|soy|i'm|i’m|im|i am|habla)\\s+(${FULL_NAME})`,
  "giu",
);
/** "hi its walt from the church" */
const LOWER_CASE = new RegExp(
  `(?:this is|it's|its|soy|im|i'm)\\s+(${WORD})\\s+(?:from|with|at|over|calling|again|de)(?=\\s)`,
  "iu",
);
/** "Jim Ratliff here." */
const IS_HERE = new RegExp(`^[\\s"“]*(${FULL_NAME}?)\\s+here\\b`, "u");
/** "Roger Applewhite. Got hit..." */
const OPENS_WITH = /^[\s"“]*(\p{Lu}[\p{L}'’-]+\s+\p{Lu}[\p{L}'’-]+)[.](?=\s)/u;
/** "Thanks, Dana" on the last line. */
const SIGNED = new RegExp(
  `(?:thanks|thank you|thx|regards|gracias|sincerely|best|[-–—])[\\s,.!-]*(${FULL_NAME})\\s*[.!]?\\s*$`,
  "iu",
);

const isCapitalised = (word: string) => /^\p{Lu}/u.test(word);

/** Leading words that can be a name; stops at the first that cannot. */
function nameWords(found: string, needsCapital: boolean): string[] {
  const words = found.split(/\s+/);
  const stop = words.findIndex(
    (word) =>
      NOT_A_NAME.has(word.toLowerCase().replace(/['’]/g, "")) || (needsCapital && !isCapitalised(word)),
  );
  const kept = stop === -1 ? words : words.slice(0, stop);
  return kept.some((word) => STREET.test(word)) ? [] : kept;
}

function tidy(word: string): string {
  return isCapitalised(word) && !/^\p{Lu}{2,}$/u.test(word)
    ? word
    : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** The name somebody gives in a message, if they give one. */
export function findName(original: string): { name: string; span: Span } | undefined {
  const isShouted = original === original.toUpperCase();
  const attempts: { match: RegExpMatchArray | null; needsCapital: boolean; minWords?: number }[] = [
    { match: original.match(TOLD), needsCapital: false },
    ...[...original.matchAll(SAID)].map((match) => ({ match, needsCapital: true })),
    { match: original.match(IS_HERE), needsCapital: true },
    { match: original.match(OPENS_WITH), needsCapital: true, minWords: 2 },
    { match: original.match(SIGNED), needsCapital: true },
    { match: original.match(LOWER_CASE), needsCapital: false },
  ];
  for (const { match, needsCapital, minWords = 1 } of attempts) {
    if (!match || match.index === undefined || (needsCapital && isShouted)) continue;
    const words = nameWords(match[1], needsCapital);
    if (words.length < minWords) continue;
    const start = match.index + match[0].lastIndexOf(match[1]);
    const last = words.at(-1) ?? "";
    const end = original.indexOf(last, start + words.slice(0, -1).join(" ").length) + last.length;
    return { name: words.map(tidy).join(" "), span: { start, end } };
  }
  return undefined;
}
