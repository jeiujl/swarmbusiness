import type { Message } from "../comment-replies/message";
import type { Manner } from "../comment-replies/manner";

/** Reads an offer: what they've said already, what is missing, and what to be careful of. */

export type OfferKind = "brand" | "creator" | "press" | "footage" | "agency";

function offerKindOf({ tidy }: Message): OfferKind {
  if (/\b(?:licen[cs]e|repost|re-?use|use) (?:your |the |this |one of your )?(?:\w+ )?(?:video|clip|footage|photos?|reel|picture|timelapse|image)\b|\b(?:video|clip|footage|photo|reel) in (?:a|an|our|the) \b/.test(tidy)) return "footage";
  if (/\b(?:represent (?:you|\d+|creators)|we represent|join our roster|talent (?:agency|manager)|do you have (?:management|an agent|representation)|are you signed)\b/.test(tidy)) return "agency";
  if (
    /\b(?:podcast|radio|interview|journalist|reporter|newspaper|magazine|newsletter|article|piece (?:about|on|for)|panel|festival|conference|summit|speak at|guest on|breakfast show|tv (?:show|programme)|a few questions|keynote|book club|feature you|run a piece)\b/.test(tidy)
  ) {
    return "press";
  }
  const together = /\b(?:together|swap|joint|team up|both film|co-?writ\w+|with you on (?:a|something))\b/.test(tidy);
  const isBrand = /\b(?:brand|our (?:product|app|company|range|launch|serum|campaign|budget|client)|we (?:make|sell|launched)|paid|budget|fee|rates?|sponsor\w*|gift\w*|free)\b|[$\u00A3\u20AC]\d/.test(tidy);
  if (together && !isBrand) return "creator";
  return "brand";
}

/** What a creator needs to know before a yes. */
const ESSENTIALS = {
  brief: /\b(?:brief|script|we(?:'d| would) (?:need|want|like) (?:a|you to|\d+)|\d+ (?:reels?|stories|videos?|posts?)|(?:one|two|three|four|five) (?:reels?|stories|videos?|posts?|clips?))\b/,
  budget: /[$\u00A3\u20AC] ?\d|\b\d[\d,.]*k? ?(?:dollars|pounds|euros|usd|gbp|eur)\b|\b(?:budget|fee) (?:is|of)\b|\b\d+% (?:commission|on every)|\bfor two posts\b|\bbudget (?:is |of )?\d/,
  timeline: /\bdeadline (?:is|of|on)\b|\b(?:in|by|on|before|this|next|for) (?:january|february|march|april|may|june|july|august|september|october|november|december|spring|summer|autumn|winter|christmas|(?:the )?\d{1,2}(?:st|nd|rd|th)|next (?:week|month)|the end of)\b/,
  usage: /\b(?:usage|rights|whitelist\w*|run (?:it|your \w+) as an ad|paid ads|perpetuity|licen[cs]e|exclusiv\w+)\b/,
} as const;

type Essential = keyof typeof ESSENTIALS;

const WORDING: Readonly<Record<Manner, Readonly<Record<Essential, string>>>> = {
  dry: { brief: "what's the brief", budget: "what's the budget", timeline: "when do you need it", usage: "where and how long would you use the video" },
  brisk: { brief: "the brief", budget: "the budget", timeline: "the deadline", usage: "where and how long you'd use the video" },
  chatty: { brief: "what you'd want in it", budget: "the budget", timeline: "when you'd need it", usage: "where and how long you'd use the video" },
  formal: { brief: "what you have in mind", budget: "the budget", timeline: "your timeline", usage: "how and for how long you would use the video" },
  plain: { brief: "the brief", budget: "the budget", timeline: "the timeline", usage: "where and how long you'd use the video" },
};

export interface Offer {
  kind: OfferKind;
  /** Everything they haven't said yet, as one phrase: "the budget and the timeline". */
  asks: string;
  /** "free account", when they offer a thing. */
  gift: string | null;
  /** The gift is all there is: no fee is mentioned. */
  giftOnly: boolean;
}

function joinUp(parts: readonly string[]): string {
  if (parts.length < 2) return parts.join("");
  const last = parts.at(-1)!;
  // "The brief, and where and how long" needs the comma to hold together.
  return `${parts.slice(0, -1).join(", ")}${parts.length > 2 || last.includes(" and ") ? "," : ""} and ${last}`;
}

const GIFT =
  /\b(?:free|complimentary) (?!to\b|of\b|for\b|on\b|in\b|at\b|after\b|before\b|from\b|when\b|if\b|or\b|this\b|next\b|and\b|the\b|any\b|some\b|now\b|later\b|today\b|tomorrow\b|tonight\b|\w+day\b|sometime\b)([a-z]+(?: [a-z]+)?)\b|\b(?:gift|send|sending) you (?:over )?(?:a|an|some|one of|our|the|two)(?: of)?(?: our| my)?(?: free| new)* ([a-z]+(?: [a-z]+)?)\b/;
const NOT_A_GIFT = /^(?:shipping|delivery|exposure|email|brief|contract|details|link|message|quote|info\w*|more|it|them|over|content)\b/;
const AFTER_THE_GIFT = / (?:and|in|for|to|so|with|on|if|when|we|you|it|that|from|over|via|or|please)$/;

export function readOffer(message: Message, manner: Manner): Offer {
  const { tidy } = message;
  const missing = (Object.keys(ESSENTIALS) as Essential[]).filter((item) => !ESSENTIALS[item].test(tidy));
  // Usage rights are worth asking about even when they have been mentioned.
  const wanted = missing.length > 0 ? missing : (["usage"] as const);
  const match = GIFT.exec(tidy);
  const thing = (match?.[1] ?? match?.[2] ?? "").replace(AFTER_THE_GIFT, "").trim();
  const isFree = /\b(?:free|complimentary)\b/.test(match?.[0] ?? "");
  const gift = thing && !NOT_A_GIFT.test(thing) ? `${isFree ? "free " : ""}${thing}` : null;
  return {
    kind: offerKindOf(message),
    asks: joinUp(wanted.map((item) => WORDING[manner][item])),
    gift,
    giftOnly: gift !== null && !ESSENTIALS.budget.test(tidy),
  };
}

/** Terms worth a second look. Not reasons to say no, reasons to ask. */
export function cautionsIn({ tidy }: Message, offer: Offer): string[] {
  const found: [boolean, string][] = [
    [offer.giftOnly && /\brates?\b/.test(tidy), "Mentions a gift and your rates in the same message. Find out which one it is"],
    [offer.giftOnly || /\b(?:no fee|product only|can't (?:pay|offer payment)|unpaid|gifted)\b/.test(tidy), "Offers a product. A free product is not a fee"],
    [/\bexposure\b/.test(tidy), "Offers exposure instead of money"],
    [/\b(?:perpetuity|forever|unlimited|full (?:usage )?rights|all rights|own the content)\b/.test(tidy), "Wants to keep using your video for good"],
    [/\b(?:whitelist\w*|as an ad|paid ads|boost your|spark ads)\b/.test(tidy), "Wants to run your video as an advert, which is worth more than a post"],
    [/\bexclusiv\w+\b/.test(tidy), "Wants you to turn down their rivals"],
    [/\b(?:our script|approve|approval|sign off|talking points)\b/.test(tidy), "Wants a say over your words"],
    [/\b(?:commission|affiliate|per sale)\b/.test(tidy), "Pays only when something sells"],
    [/\bendors\w+\b/.test(tidy), "Asks you to vouch for it, which is more than showing it"],
  ];
  return found.filter(([applies]) => applies).map(([, flag]) => flag);
}

const CHECKLIST: Readonly<Record<OfferKind, readonly string[]>> = {
  brand: [
    "Read the brief before you say yes",
    "Agree a fee in money. A free product is not a fee",
    "Get the usage rights in writing: where, how long, and if they can run it as an advert",
    "Ask if they'd want you to turn down their rivals",
    "Label it as a paid partnership, gifted things included",
  ],
  creator: ["Decide whose page it goes on, and who edits", "Look at their page first", "If either of you is being paid for it, label it as a paid partnership"],
  press: ["Ask for the questions in advance", "Ask if it's paid, or if they cover your travel", "Ask where and when it will be used", "If a brand is paying for it, label it as a paid partnership"],
  footage: ["Agree the fee, where it's shown and for how long, in writing", "Ask to be credited by name", "Check nobody else owns part of it, the music included", "If they want you to share it too, label it as a paid partnership"],
  agency: ["Ask what percentage they take, and of what", "Check how long you'd be signed for and how you'd leave", "Talk to someone they already represent", "Check who labels posts as a paid partnership, you or them"],
};

export function dealChecklist(kind: OfferKind): string[] {
  return [...CHECKLIST[kind]];
}
