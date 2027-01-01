import type { CatalogIndex } from "@/lib/engine/book-index";
import { asFraction, isSize } from "@/lib/engine/numbers";
import type { Token } from "@/lib/engine/tokens";
import { isTradeNoun } from "@/lib/engine/words";

/** What a run of tokens gives away before anything is matched: whether it names a thing, counts it, or only describes it. */

/** Facts that name the goods without a noun. "12/2" is cable, "20x25x1" a filter, "45/5" a capacitor. */
const NAMING_FACTS = new Set(["cable", "mfd", "dims", "refrigerant", "code", "merv", "family"]);

const nameOf = (meaning: string) => (meaning.startsWith("@") ? meaning.slice(1, meaning.indexOf("=")) : null);

/** A word for a kind of thing: "breaker", or "hole saw", which we know of and do not stock. */
export const isNoun = (token: Token, index: CatalogIndex): boolean => token.means.some((m) => index.nouns.has(m) || isTradeNoun(m));

/** "208/230" and "120/277" are supplies, not things. */
const isSupply = (value: string) => value.split("/").every((side) => Number(side) >= 100);

/** Names a thing we know: a part number, a trade noun, or a figure only one kind of thing has. */
export function namesGoods(token: Token, index: CatalogIndex): boolean {
  switch (token.kind) {
    case "part":
      return true;
    case "code":
      return token.means.length > 0;
    case "word":
      return isNoun(token, index);
    case "fact":
      // The T of EMT is for tubing. "PVC" says nothing but what a thing is made of.
      return token.means.some((m) => NAMING_FACTS.has(nameOf(m) ?? "") || m === "@material=EMT");
    case "number":
      // "45/5" and "12/2" are pairs. "3/4" is a size, and a size is no thing.
      return token.value.includes("/") && !isSize(token.value) && !isSupply(token.value) && token.means.some((m) => index.answers(m));
    default:
      return false;
  }
}

/** What stands on their equipment and their papers: "RTU-204", "WO-20041-7". No maker numbers a part that way. */
const TAG = /^(?:rtu|ahu|mau|erv|vav|ef|sf|rf|cu|ac|hp|wh|wo|so|po|p\.o|rfq|rfp|job|inv|quote|qt|q|ref|tag|bldg|rm|room|apt|unit|suite|ste|van|truck|lot|ckt|lp|mdp|mcc|panel|dwg|sht|sheet|ext|tkt|ticket|case|sn|acct)[-#.]?\d/i;

/** A part number, ours or somebody else's: "QOB2150VH", "XZ-99881-B", "100-4471". */
export const isPartNumber = ({ kind, value }: Token): boolean => kind === "part" || (kind === "code" && value.length > 5 && (value.match(/\d/g) ?? []).length > 2 && !TAG.test(value));

/** A bare whole number, which may be how many. */
export const isCount = (token: Token): boolean =>
  token.kind === "number" && Number.isInteger(token.n) && token.n > 0 && token.n < 200_000 && token.unit !== "FT" && token.unit !== "LB";

/** Says something about the goods, whether or not it names them. */
export const tells = (token: Token): boolean =>
  token.kind === "part" || token.kind === "code" || token.kind === "fact" || token.kind === "word" || token.kind === "brand" ||
  (token.kind === "number" && !isCount(token));

/** Attributes a token states, with every value it may stand for. A bare fraction is a size. */
export function stated(token: Token): Map<string, Set<string>> {
  const facts = new Map<string, Set<string>>();
  if (token.kind === "number" && isSize(token.value)) facts.set("size", new Set([asFraction(token.value) ?? token.value]));
  if (token.kind !== "fact" && token.kind !== "number") return facts;
  for (const meaning of token.means) {
    const name = nameOf(meaning);
    if (!name) continue;
    const values = facts.get(name) ?? new Set();
    values.add(meaning.slice(meaning.indexOf("=") + 1));
    facts.set(name, values);
  }
  return facts;
}

/** Whether two runs of tokens state different values for one attribute: black and white, 3/4 and 1/2. */
export function disagree(a: Token[], b: Token[]): boolean {
  const known = a.map(stated).filter((facts) => facts.size > 0);
  return b.map(stated).some((facts) => {
    if (facts.size === 0) return false;
    const shared = known.filter((other) => [...facts.keys()].some((name) => other.has(name)));
    return shared.length > 0 && shared.every((other) => [...facts].every(([name, values]) => ![...(other.get(name) ?? [])].some((v) => values.has(v))));
  });
}

/** What people say and part lists do not. */
const SPOKEN = new Set(
  `i i'm i'll i've i'd im ive we we're we'll we've you you're your he she they it it's its that's there there's is are was were be been
  have has had can can't could would should will won't don't dont didn't do does did please need needs want get send give know let me us
  my our this that these those if when what where how because so but just also like thanks hey hi looking sorry the them from about
  necesito quiero ocupo tienen puede para que por favor me los las`.split(/\s+/),
);

export const spokenWords = (text: string): number => text.split(/[^a-z']{1,40}/).filter((word) => SPOKEN.has(word)).length;
