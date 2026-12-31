import { splitMessages, spanOfRows, type Message } from "@/lib/engine/messages";
import type { TextRow } from "@/lib/engine/rows";
import { plain } from "@/lib/engine/text";
import type { Span } from "@/lib/types";

/** Tells the request itself from the greeting, the signature and the small print around it. */

export interface Ignored extends Span {
  reason: string;
}

export interface Section extends Message {
  /** What is left once greeting, signature and disclaimer are set aside. */
  request: TextRow[];
  signature: TextRow[];
  /** What was set aside, and why. */
  aside: Ignored[];
}

const GREETING =
  /^(?:hi|hey|hello|yo|good (?:morning|afternoon|evening|day)|morning|afternoon|evening|dear|greetings|hola|buenos dias|buenas tardes|gentlemen|folks|team|all(?=[,:!.-]|$)|to whom it may concern)\b[a-z .,&'/-]{0,40}[,:!.-]{0,3}$/;
const SIGN_OFF =
  /^(?:(?:many |much )?thank(?:s| you)(?: (?:again|much|a lot|a bunch|a million|so much|very much|in advance|for your help|you|all|guys|sir|buddy|man))?|thx|tks|tia|ty|regards|(?:kind|warm|best) regards|best|best wishes|sincerely|cheers|respectfully|v\/r|gracias|muchas gracias|saludos|atentamente|appreciate (?:it|you|the help)|talk soon|later)\b[,.!\s-]{0,4}(?:(?!need|send|please|for|on)[a-z][a-z.']{0,20}\s?){0,3}[,.!]{0,2}$/;
const SENT_FROM = /^(?:sent from my |sent via |get outlook for |enviado desde mi )/;
const DISCLAIMER =
  /^\W{0,5}(?:confidential(?:ity)?\b|this (?:e-?mail|message|communication|transmission)\b.{0,60}\b(?:confidential|intended|privileged|contain|may)|the information (?:contained|in this)|if you (?:are not the intended|have received this|received this)|notice:|disclaimer|please consider the environment|unsubscribe\b|to unsubscribe|virus.free|caution: (?:this|external)|\[external\]|external (?:email|sender))/;
/** Things only a signature has. */
const CONTACT_MARK = /[a-z0-9]@[a-z0-9]|\bwww\.|\.example\b|\.com\b|\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}|\b555-\d{4}|\b[a-z]{2}\.? \d{5}(?:-\d{4})?$/;
const TITLE_MARK =
  /\b(?:inc|llc|l\.l\.c|corp|co\.|company|ltd|services|contractors?|contracting|electric|electrical|mechanical|heating|cooling|plumbing|hvac|refrigeration|manager|foreman|superintendent|supervisor|buyer|purchasing|procurement|estimator|owner|president|project manager|technician|tech|engineer|maintenance|facilities|operations|office|cell|mobile|phone|fax|direct)\b/;
const NAME_ROW = /^[-~*\s]{0,3}[a-z][a-z.'-]{0,20}(?: [a-z][a-z.'-]{0,20}){0,3},?$/;

const longest = 14;

/**
 * Whether a row asks for goods by itself. `counted` wants a count in front of
 * them, because "Master lic. 30-452" is no part number.
 */
export type ItemTest = (row: TextRow, counted?: boolean) => boolean;

/** Finds where the signature starts and ends, as positions in the rows. `name` is the sender's. */
function signatureIn(rows: TextRow[], isItem: ItemTest, name: string | null): [from: number, to: number] | null {
  for (let i = 0; i < rows.length; i++) {
    const { text } = rows[i];
    const dashes = /^-{2,3}$/.test(text);
    const signs = i > 0 && name !== null && text.replace(/[^a-z ]/g, "").trim() === name;
    if (!dashes && !signs && !SIGN_OFF.test(text) && !SENT_FROM.test(text)) continue;
    let j = i + 1;
    while (j < rows.length && j - i < longest && !isItem(rows[j], dashes) && !/^p\.?s\b/.test(rows[j].text)) j++;
    // "Need the following, thanks" stands above the list.
    if (j === rows.length || (j > i + 1 && (rows[j].opens || /^p\.?s\b/.test(rows[j].text)))) return [i, j];
  }
  // No sign-off: walk up from the bottom while the rows look like a card.
  let start = rows.length;
  let marks = 0;
  while (start > 0 && rows.length - start < longest) {
    const { text } = rows[start - 1];
    const contact = CONTACT_MARK.test(text);
    const strong = contact || (TITLE_MARK.test(text) && text.length < 70 && !/\d/.test(text));
    if (!strong && !(NAME_ROW.test(text) && text.length < 50)) break;
    if (isItem(rows[start - 1]) || /[?:]$/.test(text)) break;
    if (strong) marks++;
    start--;
  }
  while (start < rows.length && marks > 0 && rows.length - start > marks + 3) start++;
  const signed = rows.length - start === 1 && /^[-~]\s?[a-z]+$/.test(rows[start].text);
  return start < rows.length && (marks > 0 || signed) ? [start, rows.length] : null;
}

function cut(message: Message, isItem: ItemTest, name: string | null): Section {
  let rows = message.body;
  const aside: Ignored[] = [];
  const setAside = (some: TextRow[], reason: string) => {
    if (some.length > 0) aside.push({ ...spanOfRows(some), reason });
  };
  setAside(message.header, "Mail header");

  const banner = rows.findIndex((row) => DISCLAIMER.test(row.text));
  if (banner >= 0) {
    // At the top it is a warning the mail system added. Lower down it runs to the end.
    let end = banner + 1;
    while (end < rows.length && (banner > 1 || !rows[end].opens) && !isItem(rows[end])) end++;
    setAside(rows.slice(banner, end), banner > 1 ? "Disclaimer" : "Mail system notice");
    rows = [...rows.slice(0, banner), ...rows.slice(end)];
  }
  if (rows.length > 0 && GREETING.test(rows[0].text)) {
    setAside(rows.slice(0, 1), "Greeting");
    rows = rows.slice(1);
  }
  const signed = signatureIn(rows, isItem, name && plain(name).replace(/[^a-z ]/g, ""));
  const signature = signed ? rows.slice(...signed) : [];
  setAside(signature, "Signature");
  return { ...message, aside, signature, request: signed ? [...rows.slice(0, signed[0]), ...rows.slice(signed[1])] : rows };
}

/** The messages of a document, each with its request told apart from the rest. `sender` wrote the first one. */
export const layOut = (raw: string, rows: TextRow[], isItem: ItemTest, sender: string | null): Section[] =>
  splitMessages(raw, rows).map((message, i) => cut(message, isItem, message.from?.name ?? (i === 0 ? sender : null)));
