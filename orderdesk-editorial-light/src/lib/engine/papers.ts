import type { RemarkTopic } from "@/lib/types";

/**
 * Papers that travel with an order and hold none: a W-9, a certificate of
 * insurance, a tax certificate, a safety data sheet. They are full of numbers
 * beside words, and every one of those would make a line.
 */

export interface Paper {
  topic: Extract<RemarkTopic, "tax" | "papers">;
  /** Why nothing was read from it, for a person. */
  reason: string;
}

/** The words of a file name. */
const inName = (...words: string[]) => new RegExp(`(?<![a-z])(?:${words.join("|")})(?![a-z])`);
const TAX = inName("tax", "exempt(?:ion)?", "resale");
/** Papers that go with many orders and never hold one. */
const PAPERS = inName("w ?9", "coi", "insurance", "cert(?:ificate)?s?", "credit app(?:lication)?", "licen[cs]e", "terms", "m?sds", "maps?", "directions", "logo", "signature", "banner");
/** They go with an order as well, unless nothing else says what is wanted. */
const DRAWINGS = inName("drawings?", "dwg", "dxf", "plans?", "submittals?", "(?:cut|data|spec) ?sheets?", "brochures?", "ics");

/** What a file is by its name when it holds no order, or null when it may. */
export function paperNamed(name: string, hasGoods: boolean): Paper["topic"] | null {
  const words = name.toLowerCase().replace(/[^a-z\d]+/g, " ");
  if (TAX.test(words)) return "tax";
  return PAPERS.test(words) || (hasGoods && DRAWINGS.test(words)) ? "papers" : null;
}

/** What only one kind of paper says. `enough` of these, and it is one. */
const KINDS: { topic: Paper["topic"]; reason: string; enough: number; signs: RegExp[] }[] = [
  {
    topic: "papers", reason: "A W-9 tax form, and no order", enough: 2,
    signs: [/\bform ?w ?-? ?9\b/, /request for taxpayer/, /taxpayer identification number/, /federal tax classification/, /backup withholding/, /\b(?:social security|employer identification) number\b/],
  },
  {
    topic: "papers", reason: "A certificate of insurance, and no order", enough: 3,
    signs: [/certificate of (?:[a-z]+ )?insurance/, /\bacord\b/, /each occurrence/, /\baggregate\b/, /certificate holder/, /additional insured/, /policy (?:number|no\b|eff|exp|period)/, /\bworkers'? comp/, /\bumbrella\b/, /\binsurer\b|\binsured\b/],
  },
  {
    topic: "tax", reason: "A tax certificate, and no order", enough: 3,
    signs: [/\b(?:resale|exemption|exempt use|tax[- ]exempt) certificate\b|\bcertificate of (?:resale|exemption)\b/, /\bpurchaser\b|\bname of buyer\b/, /\bseller\b/, /\bpenalt|\bperjury\b|\bi (?:hereby )?certify\b/, /\bdepartment of revenue\b|\bsales (?:and use )?tax\b/, /\bfor resale\b|\bexempt (?:purpose|organization|from)\b/],
  },
  {
    topic: "papers", reason: "A safety data sheet, and no order", enough: 3,
    signs: [/\bsafety data sheet\b/, /\bfirst[- ]aid\b/, /\bhazard/, /\bpictograms?\b|\bsignal word\b/, /\bfire[- ]?fighting\b/, /\bhandling and storage\b/, /\baccidental release\b/, /\bcas (?:no|number|#)/, /\bcomposition\b/],
  },
  {
    topic: "papers", reason: "A credit application, and no order", enough: 2,
    signs: [/\bcredit application\b|\bapplication for credit\b/, /\btrade references?\b/, /\bcredit limit requested\b|\bamount of credit\b/, /\byears in business\b/, /\bpersonal guarant/, /\bbank references?\b/],
  },
  {
    topic: "papers", reason: "Terms and conditions, and no order", enough: 3,
    signs: [/^\W*(?:[a-z]+ ){0,3}terms (?:and|&) conditions\b/, /\bindemnif/, /\bgoverning law\b|\bgoverned by the laws\b/, /\bseller (?:warrants|shall)\b|\bbuyer (?:may|shall)\b/, /\bforce majeure\b/, /\blimitation of liability\b/, /\btime is of the essence\b/, /\bwarrant(?:y|ies)\b/],
  },
];

/** The headings of a maker's data sheet, each on a row of its own or at the start of one. */
const OF_A_DATA_SHEET =
  /^\W*(?:(?:key |product |technical |general )?(?:features(?: (?:and|&) benefits)?|specifications?|description|overview|data|information)|range of product|ordering (?:information|data|guide)|dimensions?(?:al data)?|electrical (?:data|ratings?|characteristics)|mechanical (?:data|characteristics)|environment(?:al)?(?: (?:data|ratings?))?|applications?|certifications?|approvals|agency listings?|standards|accessories|performance data|materials? of construction|mounting mode|breaking capacity|rated (?:current|voltage)|line rated current|operating (?:temperature|pressure)|number of units in package|package \d weight|net weight|contractual warranty|warranty|submittal(?: data| sheet)?|catalog (?:number|no\.?)|height|width|depth|weight|main)\b/;
const HEADS_A_SHEET = 4;
/** A form with a count on it may be an order, whatever else it says. */
const MAY_ORDER = /\b(?:qty|quantity|purchase order|requisition|rfq|request for (?:quote|quotation)|bill of materials?|material list|parts list|please (?:quote|send|ship|price|order|supply))\b/;

/**
 * What a file with words in it is when nothing in it is ordered, or null. `hasGoods`:
 * the mail itself names what they want. `counts`: the file counts goods of ours, and
 * then its name alone proves nothing.
 */
export function paperIn(name: string, rows: string[], { hasGoods, counts }: { hasGoods: boolean; counts: () => boolean }): Paper | null {
  const text = rows.join("\n").toLowerCase();
  const kind = KINDS.find(({ signs, enough }) => signs[0].test(text) && signs.filter((sign) => sign.test(text)).length >= enough);
  // Terms are printed below many a purchase order.
  if (kind && !(kind.reason.startsWith("Terms") && MAY_ORDER.test(text.replace(/\bpurchase order\b/g, "")))) return { topic: kind.topic, reason: kind.reason };
  if (MAY_ORDER.test(text)) return null;
  if (hasGoods && rows.filter((row) => OF_A_DATA_SHEET.test(row.toLowerCase())).length >= HEADS_A_SHEET) return { topic: "papers", reason: "A data sheet, and no order" };
  const topic = paperNamed(name, hasGoods);
  return topic && !counts() ? { topic, reason: topic === "tax" ? "A tax paper, and no order" : "A paper that goes with the order, and holds none" } : null;
}
