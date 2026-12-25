import { likeCase } from "../match";
import { swap } from "../tell";
import { look, shape, swapAll } from "./shape";

/** Work dressed up as scenery: landscapes to face and complexities to navigate. */

const PLAIN_LANDSCAPE: Readonly<Record<string, string>> = {
  digital: "the internet",
  online: "the internet",
  competitive: "the competition",
  current: "the market",
  modern: "the market",
  political: "politics",
  financial: "finance",
  social: "social media",
  media: "the media",
  job: "the job market",
  creator: "the creator world",
  startup: "the startup world",
  ai: "AI",
};
export const landscape = shape(
  look("landscape", "buzzword", "strong", "Fields and hills are a landscape. This is a market."),
  `\\b(?:the|this|today's|our) (?:(?:ever-\\w+|rapidly \\w+|constantly \\w+|current|modern|complex|crowded|vast|entire|whole),? )*(digital|online|content|marketing|digital marketing|social|social media|media|business|creator|competitive|tech|ai|startup|retail|e-commerce|ecommerce|fitness|wellness|beauty|fashion|food|education|job|political|financial|current|modern) landscape\\b|\\bthe (?:ever-\\w+ |changing |current )?landscape of `,
  (match, reading, kind) => {
    const field = match[1]?.toLowerCase();
    if (!field) return swap(kind, match.index, match.index + match[0].trimEnd().length, null);
    return swapAll(match, reading, kind, PLAIN_LANDSCAPE[field] ?? field);
  },
);

/** Things people get through, more than deal with. */
const LIFE = /^(?:parenthood|motherhood|grief|life|change|transition|uncertaint\w+|ups and downs)$/;
const GET_THROUGH = { navigate: "get through", navigates: "gets through", navigating: "getting through", navigated: "got through" } as const;
const NAVIGATE = { navigate: "deal with", navigates: "deals with", navigating: "dealing with", navigated: "dealt with" } as const;
export const navigate = shape(
  look("navigate", "buzzword", "mild", "People find their way, or get through it."),
  `\\b(navigate|navigates|navigating|navigated) (?:the )?((?:[\\w'-]+ ){0,3}?)(complexities|complexity|challenges|intricacies|nuances|ups and downs|waters|world|realm|landscape|terrain|maze|uncertaint\\w+|parenthood|motherhood|grief|life|change|process|transition)( of)?\\b`,
  (match, reading, kind) => {
    const thing = match[3]!.toLowerCase();
    const to = (LIFE.test(thing) ? GET_THROUGH : NAVIGATE)[match[1]!.toLowerCase() as keyof typeof NAVIGATE];
    const isPadding = /^(?:complexit\w+|intricacies|nuances|waters|world|realm|landscape|terrain|maze|process)$/.test(thing);
    // "Navigating the complexities of buying a house" is buying a house.
    const doing = /^ \w+ing\b/i.test(reading.flat.slice(match.index + match[0].length, match.index + match[0].length + 20));
    if (match[4] && isPadding) return swapAll(match, reading, kind, doing && /ing$/i.test(match[1]!) ? null : to);
    return swap(kind, match.index, match.index + match[1]!.length, likeCase(match[1]!, to));
  },
);
