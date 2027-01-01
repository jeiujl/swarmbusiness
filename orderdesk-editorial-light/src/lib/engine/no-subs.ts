import type { TextRow } from "@/lib/engine/rows";
import type { Reader } from "@/lib/engine/tokens";
import type { Span } from "@/lib/types";

/** Whether it has to be exactly these parts: "no subs", "Square D only", "call before you sub". */

const words = (list: string) => list.trim().split(/\s*\n\s*/).join("|");
const SWAP = "(?:sub(?:s|bing)?|substitut(?:es?|ing|ions?)|swap(?:ping)?|switch(?:ing)? (?:it |them |anything |brands? )?out|chang(?:e|ing) (?:the )?(?:brands?|makers?|anything))";
const NO_SUBS = new RegExp(
  String.raw`\b(?:${words(String.raw`
    (?:no|sin|zero) (?:subs?|substitut(?:es?|ions?)|alternates?|alternatives?|equals?|equivalents?|sustitutos?|cambios|generics?|knock ?-?offs?|aftermarket|off[ -]?brands?)
    (?:do not|don't|dont|please don't|cannot|can't) (?:sub|substitute|swap|switch out|accept (?:subs|alternates|equals))
    exact (?:match|parts?|items?|brands?|models?|numbers?|(?:part|model|item) numbers?) only
    must be exact(?:ly)?
    exactly as (?:listed|specified|written)
    as (?:specified|listed|written|spec'?d)(?: only|,? no exceptions?)
    only the exact
    (?:exact(?:ly)? (?:the )?)?same (?:brand|make|manufacturer) (?:only|please|pls|as)
    exact(?:ly)? (?:the )?same (?:brand|make|manufacturer|part|model)
    (?:oem|factory|genuine|original|name[ -]brand)(?: (?:parts?|brands?|equipment|stuff))? only
    brand is (?:not|non-?) ?negotiable
    substitut(?:es|ions?) (?:will be|are|is) (?:rejected|refused|not (?:accepted|allowed|ok|okay|acceptable|permitted))
    (?:call|ask|check|text|e-?mail|phone|let me know)(?: with)?(?: me| us)?(?: first)? before (?:you |any |making any )?${SWAP}
    if you (?:have|need|want) to ${SWAP}\b[^.;!?]{0,20} (?:call|ask|check|text|e-?mail|let (?:me|us) know)
  `)})(?![a-z])`,
);
const SUBS_FINE = /\b(?:or (?:approved )?equal|equal(?:s)? (?:ok|okay|fine|accepted)|subs? (?:is |are )?(?:ok|okay|fine|welcome|accepted)|no subs unless|no substitutions unless)\b/;

/** The maker's name in these is a star: "* only please", "must be *", "only *, nothing else". */
const ONE_MAKER = /^\W*(?:[a-z ]{1,24}[:,] ?)?(?:(?:(?:it |they |these |this |all |everything )?(?:must|has to|have to|needs? to|should|gotta) (?:all )?be|only(?: (?:use|want|take|accept|send|quote))?|stick (?:with|to)|stay with|we only (?:use|take|buy|run)) \*(?: \*)?(?: (?:brand|only|breakers|stuff|parts))*|\*(?: \*)?(?: brand| breakers| stuff| parts)? (?:only|or nothing|nothing else|exclusively))(?:,? (?:please|pls|on (?:this|these|the breakers|everything)|thanks|thx|nothing else|no exceptions))*\W*$/;

/** Where a row says it has to be exactly this part, or null. */
export function noSubsIn(row: TextRow, reader: Reader): Span | null {
  if (SUBS_FINE.test(row.text)) return null;
  const found = NO_SUBS.exec(row.text);
  if (found) return { start: row.start + found.index, end: row.start + found.index + found[0].length };
  if (!/\b(?:only|must|to be|stick|stay|nothing|exclusively)\b/.test(row.text)) return null;
  // A sentence of its own. "4 QO120, Square D only" says which breaker they mean.
  const makers = reader.tokens(row.from, row.to).filter(({ kind }) => kind === "brand");
  if (makers.length === 0) return null;
  for (const said of row.text.matchAll(/[^.;!?]+/g)) {
    let named = "";
    let at = row.start + said.index;
    const end = at + said[0].length;
    for (const maker of makers) {
      const [from, to] = [reader.atoms[maker.at].start, reader.atoms[maker.next - 1].end];
      if (from < at || to > end) continue;
      named += `${row.text.slice(at - row.start, from - row.start)}*`;
      at = to;
    }
    named += row.text.slice(at - row.start, end - row.start);
    if (named.includes("*") && ONE_MAKER.test(named)) {
      const lead = /^\s*/.exec(said[0])![0].length;
      return { start: row.start + said.index + lead, end: row.start + said.index + said[0].trimEnd().length };
    }
  }
  return null;
}
