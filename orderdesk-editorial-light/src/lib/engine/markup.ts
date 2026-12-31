/**
 * HTML that a copy or a web form left in the text. The marks are painted over in
 * place, so that every position stays what it was: "3/4&quot; tee<br>" reads as
 * 3/4" tee and the end of a row.
 */

/** Takes up room and counts as none. JavaScript treats it as white space, and nobody types it. */
export const FILLER = "\u2007";

/** What the named marks stand for. */
export const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ensp: " ", emsp: " ", thinsp: " ", shy: "", zwnj: "", zwj: "",
  ndash: "\u2013", mdash: "\u2014", lsquo: "\u2018", rsquo: "\u2019", sbquo: "\u201a", ldquo: "\u201c", rdquo: "\u201d",
  prime: "\u2032", Prime: "\u2033", bull: "\u2022", middot: "\u00b7", hellip: "\u2026", deg: "\u00b0", times: "\u00d7",
  frac12: "\u00bd", frac14: "\u00bc", frac34: "\u00be", plusmn: "\u00b1", reg: "\u00ae", copy: "\u00a9", trade: "\u2122",
  euro: "\u20ac", pound: "\u00a3", cent: "\u00a2", laquo: "\u00ab", raquo: "\u00bb", iquest: "\u00bf", iexcl: "\u00a1",
  aacute: "\u00e1", eacute: "\u00e9", iacute: "\u00ed", oacute: "\u00f3", uacute: "\u00fa", ntilde: "\u00f1", uuml: "\u00fc",
  Aacute: "\u00c1", Eacute: "\u00c9", Iacute: "\u00cd", Oacute: "\u00d3", Uacute: "\u00da", Ntilde: "\u00d1", Uuml: "\u00dc",
};

/** The character "&frac34;", "&#8243;" or "&#x2033;" stands for, or null when it is no such mark. */
export function characterFor(decimal: string | undefined, hex: string | undefined, name: string | undefined): string | null {
  if (name) return ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? null;
  const code = decimal ? Number(decimal) : parseInt(hex ?? "", 16);
  return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code < 0xe000) ? String.fromCodePoint(code) : "";
}

const BLOCKS = "br|p|div|li|tr|ul|ol|table|tbody|thead|tfoot|h[1-6]|blockquote|section|article|header|footer|pre|hr";
const CELLS = "td|th";
const PASSING = "span|b|i|u|a|strong|em|font|small|big|sup|sub|center|html|body|head|title|meta|link|img|col|colgroup|caption|label|input|button|form|style|script";
/** Only tags that exist: "<mike@dorsey.example>" and "temp <40" are none. A row break beside a block is only how the page was typed. */
const MARK = new RegExp(
  String.raw`\s{0,60}<\/?(${BLOCKS}|${CELLS})(?=[\s/>])[^<>]{0,600}>\s{0,60}|<\/?(?:${PASSING})(?=[\s/>])[^<>]{0,600}>|<!--[^>]{0,600}>|<!doctype[^>]{0,200}>|&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}\d{0,2}));`,
  "gi",
);
const LOOKS_MARKED = /<\/?[a-z!][^<>]{0,600}>|&#?[a-z\d]{2,9};/i;
/** What stands between these is for a browser. */
const UNSEEN = /<(style|script|title)(?=[\s>])[^<>]{0,600}>[^<]{0,20000}(?=<\/\1)/gi;

const painted = ({ length }: string, first = "") => first + FILLER.repeat(Math.max(0, length - first.length));

/** Whether a text has tags, or marks such as "&quot;", in it. */
export const isMarked = (text: string): boolean => (text.includes("<") || text.includes("&")) && LOOKS_MARKED.test(text);

/** The text with every mark painted over by the character it stands for, and as long as before. */
export function withoutMarks(text: string): string {
  if (!isMarked(text)) return text;
  const seen = text.replace(UNSEEN, (whole) => painted(whole));
  let ended = -1;
  return seen.replace(MARK, (whole, block: string | undefined, decimal: string | undefined, hex: string | undefined, name: string | undefined, at: number) => {
    if (whole.startsWith("&")) {
      const character = characterFor(decimal, hex, name);
      return character === null || character.length > 1 ? whole : painted(whole, character);
    }
    if (!block) return painted(whole);
    if (/^t[dh]$/i.test(block)) return painted(whole, whole.includes("</") ? "\t" : "");
    // The end of one block and the start of the next are one row break. Two times "br" are two.
    const again = ended === at && !/^br$/i.test(block);
    ended = at + whole.length;
    return painted(whole, again ? "" : "\n");
  });
}
