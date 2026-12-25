/* The house rules for words, from docs/design.md, in a form that can be checked. */

export const BANNED = /\b(?:seamless(?:ly)?|effortless(?:ly)?|powerful(?:ly)?|unlock(?:s|ed|ing)?|supercharg\w+|elevat(?:e|es|ed|ing)|revolutioni[sz]\w+|AI[- ]powered|magic(?:al|ally)?)\b/i;

/** Anything written like a phone number. */
export const PHONE = /(?:\+?\d{1,2}[\s.-]?)?\(?\b\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
/** 555-0100 to 555-0199 are set aside for fiction, so nobody gets surprise calls. */
export const PRETEND_PHONE = /\b555[\s.-]?01\d\d$/;

const PEOPLE = "people|users|customers|teams|companies|families|households|members|sign-?ups|downloads|reviews|ratings|stars|subscribers|others|friends";

/** Claims about a crowd, a queue or a clock. There's no crowd, queue or clock, so there's nothing to claim. */
const INVENTED = [
  new RegExp(`(?<!\\bup to )\\b\\d[\\d,.]*\\s?(?:k|m|million|thousand)?\\+?\\s(?:happy |other )?(?:${PEOPLE})\\b`, "gi"),
  new RegExp(`\\b(?:thousands|millions|hundreds|dozens) of (?:${PEOPLE})\\b`, "gi"),
  /\b(?:trusted|loved|used) by\b/gi,
  /\bas (?:seen|featured) (?:in|on)\b/gi,
  /\b(?:rated|voted) (?:#?\d|best|number one)/gi,
  /\b\d(?:\.\d)?\s?(?:\/|out of)\s?(?:5|10)\b/gi,
  /★|⭐/g,
  /\b(?:only )?\d+ (?:spots?|places?|seats?) (?:left|remaining)\b/gi,
  /\b(?:hurry|last chance|limited time|ends (?:soon|today|tonight|in))\b/gi,
  /\byou(?:’|')re (?:number |#)\d+/gi,
  /\b\d+ (?:ahead of|in front of) you\b/gi,
];

export const invented = (text: string) => INVENTED.flatMap((re) => text.match(re) ?? []);

/** What about a piece of text doesn't sound like the rest of the site. Empty when nothing does. */
export function unlike(text: string): string[] {
  const wrong: string[] = [];
  const say = (what: string) => wrong.push(`${what}: “${text.replace(/\s+/g, " ").trim().slice(0, 90)}”`);
  if (BANNED.test(text)) say("a word we don’t use");
  if (/—|--/.test(text)) say("a dash");
  if (/!/.test(text)) say("an exclamation mark");
  if (/\w'\w|(?:^|\s)["']\w|\w["'](?:\s|$)/.test(text)) say("typewriter quotes");
  if (/\s·\s|\s•\s/.test(text)) say("a middle dot");
  if (/\w\.\.\./.test(text)) say("three separate dots");
  return wrong;
}
