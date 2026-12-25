/** Text helpers for the reply engine: tidying what the visitor typed and flipping it into the assistant's voice. */

/** Lower-case, straight quotes, no trailing punctuation, thumbs up without a skin tone. For matching, never for display. */
export function normalize(raw: string): string {
  return expandShorthand(
    raw
      .toLowerCase()
      .replace(/[\u{1F3FB}-\u{1F3FF}\uFE0F]/gu, "")
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, " ")
      .trim(),
  ).replace(/[\s.!?,]+$/g, "");
}

const SHORTHAND: [RegExp, string][] = [
  [/\btmrw?\b|\btmw\b|\btom+or+ow?\b|\btommorr?ow\b|\btomorow\b/g, "tomorrow"],
  [/\btonite\b|\b2nite\b/g, "tonight"],
  [/\bpls\b|\bplz\b|\bplease\b/g, "please"],
  [/\bthx\b|\bthnx\b|\btysm\b|\bty\b|\btks\b/g, "thanks"],
  [/\bu\b/g, "you"],
  [/\bur\b/g, "your"],
  [/\br\b/g, "are"],
  [/\bwanna\b/g, "want to"],
  [/\bgonna\b/g, "going to"],
  [/\bgotta\b/g, "have to"],
  [/\bremid\b|\bremimd\b|\bremidn\b|\bremnd\b|\breminde\b/g, "remind"],
  [/\bresturant\b|\brestaraunt\b|\brestaurnt\b|\brestraunt\b/g, "restaurant"],
  [/\brez\b|\bressie\b|\breso\b/g, "reservation"],
  [/\bbday\b|\bb-day\b/g, "birthday"],
  [/\bappt\b/g, "appointment"],
  [/\bmtg\b/g, "meeting"],
  [/\bcal\b(?! ?\.)/g, "calendar"],
  [/\bwhats\b/g, "what's"],
  [/\bwheres\b/g, "where's"],
  [/\bwhens\b/g, "when's"],
  [/\bim\b/g, "i'm"],
  [/\bive\b/g, "i've"],
  [/\bdont\b/g, "don't"],
  [/\bcant\b/g, "can't"],
  [/\bisnt\b/g, "isn't"],
  [/\bidk\b/g, "i don't know"],
  [/\bk\b|\bkk\b|\bokay\b/g, "ok"],
];

export function expandShorthand(s: string): string {
  let out = s;
  for (const [re, to] of SHORTHAND) out = out.replace(re, to);
  return out;
}

/** Same shorthand fixes for text we show back, keeping the visitor's own capitals. */
export function cleanForTitle(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .replace(/\b(?:pls|plz|please|thanks|thank you|thx)\b[\s,.!]*$/i, "")
    .replace(/\btmrw?\b|\btmw\b/gi, "tomorrow")
    .replace(/[\s.!?,;:]+$/g, "")
    .replace(/^[\s,.:;-]+/, "")
    .trim();
}

/** Curly quotes, so nothing the assistant says has typewriter punctuation. */
export function curl(s: string): string {
  return s
    .replace(/(\w)'(\w)/g, "$1’$2")
    .replace(/(^|[\s(])'/g, "$1‘")
    .replace(/'/g, "’")
    .replace(/(^|[\s(])"/g, "$1“")
    .replace(/"/g, "”");
}

export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** "Call your mom" to "call your mom", leaving "I", acronyms and names alone. */
export const lowerFirst = (s: string) =>
  !s || /^(?:I\b|[A-Z]{2}|[A-Z][a-z]+(?:\s[A-Z]|[’']s\b))/.test(s) ? s : s[0].toLowerCase() + s.slice(1);

/** "I'm allergic to my cat" becomes "you're allergic to your cat". */
export function toSecondPerson(raw: string): string {
  const map: Record<string, string> = {
    i: "you", "i'm": "you’re", "i've": "you’ve", "i'll": "you’ll", "i'd": "you’d",
    me: "you", my: "your", mine: "yours", myself: "yourself", am: "are", we: "you", our: "your", us: "you",
    "we're": "you’re",
  };
  return raw
    .replace(/[’‘]/g, "'")
    .replace(/\b(i'm|i've|i'll|i'd|we're|i am|i was|myself|mine|my|me|i|am|we|our|us)\b/gi, (w) => {
      const k = w.toLowerCase();
      if (k === "i am") return "you’re";
      if (k === "i was") return "you were";
      return map[k] ?? w;
    });
}

const LIKING = "love|like|hate|prefer|need|want|drink|eat|take|wear|work|live|run|play|use|drive|own|study|teach|enjoy|avoid";
const TRAITS =
  "vegetarian|vegan|pescatarian|celiac|coeliac|gluten[- ]free|dairy[- ]free|kosher|halal|lactose intolerant|left[- ]handed|night owl|morning person|early riser";

/** "I love oat milk" as a memory: "Loves oat milk". */
export function toFact(raw: string): string {
  const s = cleanForTitle(raw).replace(/[’‘]/g, "'");
  const rules: [RegExp, (rest: string) => string][] = [
    [new RegExp(`^i (?:really |absolutely )?((?:${LIKING}) .+)$`, "i"), (r) => capitalize(verbS(toSecondPerson(r)))],
    [/^i(?:'m| am) (?:really |very |super |so )?(allergic to .+)$/i, (r) => capitalize(toSecondPerson(r))],
    [new RegExp(`^i(?:'m| am) (?:a |an )?(${TRAITS})$`, "i"), (r) => capitalize(r)],
    [/^i(?:'m| am) (.+)$/i, (r) => `You’re ${toSecondPerson(r)}`],
    [/^i (?:can't|cannot|can not) (.+)$/i, (r) => `Can’t ${toSecondPerson(r)}`],
    [/^i don't (.+)$/i, (r) => `Doesn’t ${toSecondPerson(r)}`],
    [/^i have (.+)$/i, (r) => `Has ${toSecondPerson(r)}`],
    [/^i always (.+)$/i, (r) => `Always ${verbS(toSecondPerson(r))}`],
    [/^i never (.+)$/i, (r) => `Never ${verbS(toSecondPerson(r))}`],
    [/^my (.+)$/i, (r) => `Your ${toSecondPerson(r)}`],
    [/^we(?:'re| are) (.+)$/i, (r) => `You’re ${toSecondPerson(r)}`],
  ];
  for (const [re, build] of rules) {
    const m = re.exec(s);
    if (m) return curl(build(m[1]));
  }
  return curl(capitalize(toSecondPerson(s)));
}

const thirdPerson = (v: string) =>
  /(?:s|sh|ch|x|z|o)$/.test(v) ? `${v}es` : /[^aeiou]y$/.test(v) ? `${v.slice(0, -1)}ies` : `${v}s`;
const verbS = (phrase: string) => phrase.replace(/^(\w+)/, (v) => thirdPerson(v.toLowerCase()));

/** Title for a reminder or task: "to call my mom" becomes "Call your mom". */
export function toTitle(raw: string): string {
  const s = cleanForTitle(raw)
    .replace(/^(?:to|that|about|of|for)\s+/i, "")
    .replace(/^(?:i\s+(?:need|have|should|must|want)\s+(?:to\s+)?)/i, "");
  return curl(capitalize(toSecondPerson(s)));
}

export function money(cents: number): string {
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString("en-US");
  const rest = String(abs % 100).padStart(2, "0");
  return `${cents < 0 ? "−" : ""}$${dollars}.${rest}`;
}

/** Drops ".00" for round amounts in running text. */
export const sayMoney = (cents: number) => (cents % 100 === 0 ? money(cents).slice(0, -3) : money(cents));

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

/** Stable pick, so the same conversation always gets the same words. */
export function pick<T>(options: readonly T[], seed: string): T {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return options[(h >>> 0) % options.length];
}

/** Only emoji (up to three), which iMessage shows large and without a bubble. */
export function isEmojiOnly(s: string): boolean {
  const t = s.replace(/\s+/g, "");
  if (!t || t.length > 40) return false;
  const seg = [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(t)];
  return seg.length <= 3 && seg.every(({ segment }) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(segment));
}

/** What replaces a card number or password, on screen and in anything saved or shared. */
export const HIDDEN = "••••••••••••";

/** Card, ID and password-like text. The world masks these instead of keeping them. */
export function isSensitive(text: string): boolean {
  if (text === HIDDEN) return true;
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(text)) return true;
  if (/\b(?:password|passcode|pin(?: code)?|cvv|cvc|ssn|social security(?: number)?)\s*(?:is|:|=)\s*\S+/i.test(text)) return true;
  for (const m of text.matchAll(/(?:\d[ -]?){13,19}/g)) if (luhn(m[0].replace(/\D/g, ""))) return true;
  return false;
}

/** For links and pictures other people will see: no email addresses, no phone numbers. */
export function maskForSharing(text: string): string {
  return text
    .replace(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi, "you@example.com")
    .replace(/(?:\+?\d[\s().-]*){9,}\d/g, "555-0100");
}

/** The checksum every payment card number passes. */
function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return digits.length >= 13 && sum % 10 === 0 && !/^0+$/.test(digits);
}
