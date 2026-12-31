import { splitMessages, spanOfRows, type Message } from "@/lib/engine/messages";
import { isNameRow, isPerson } from "@/lib/engine/names";
import type { RowTests } from "@/lib/engine/row-tests";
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
const HELLO = /^(?:hi|hey|hello|yo|good (?:morning|afternoon|evening|day)|morning|afternoon|evening|greetings|hola|buenos dias|buenas tardes)[ ,:!.-]{1,3}/;
/** "Hi Renee," in front of what they want. */
const TO_SOMEBODY = /^(?:hi|hey|hello|yo|good (?:morning|afternoon|evening|day)|morning|afternoon|evening|dear|hola|buenos dias|buenas tardes)(?: [a-z.'&/-]{1,20}){1,3}[,:!.-]{1,2} ?/;
const SIGN_OFF =
  /^(?:(?:many |much )?thank(?:s| you)(?: (?:again|much|a lot|a bunch|a million|so much|very much|in advance|for your help|you|all|guys|sir|buddy|man))?|thx|tks|tia|ty|regards|(?:kind|warm|best) regards|best|best wishes|sincerely|cheers|respectfully|v\/r|gracias|muchas gracias|saludos|atentamente|appreciate (?:it|you|the help)|talk soon|later)\b[,.!\s-]{0,4}(?:(?!need|send|please|for|on)[a-z][a-z.']{0,20}\s?){0,3}[,.!]{0,2}$/;
const SENT_FROM = /^(?:sent from my |sent via |get outlook for |enviado desde mi )/;
const DISCLAIMER =
  /^\W{0,5}(?:confidential(?:ity)?\b|this (?:e-?mail|message|communication|transmission)\b.{0,60}\b(?:confidential|intended|privileged|contain|may)|the information (?:contained|in this)|if you (?:are not the intended|have received this|received this)|notice:|disclaimer|please consider the environment|unsubscribe\b|to unsubscribe|virus.free|caution: (?:this|external)|\[external\]|external (?:email|sender))/;
/** Things only a signature has. */
const CONTACT_MARK = /[a-z0-9]@[a-z0-9]|\bwww\.|\.example\b|\.com\b|\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}|\b555-\d{4}|\b(?!po\b)[a-z]{2}\.? \d{5}(?:-\d{4})?$/;
const TITLE_MARK =
  /\b(?:inc|llc|l\.l\.c|corp|co\.|company|ltd|services|contractors?|contracting|electric|electrical|mechanical|heating|cooling|plumbing|hvac|refrigeration|manager|foreman|superintendent|supervisor|buyer|purchasing|procurement|estimator|owner|president|project manager|technician|tech|engineer|maintenance|facilities|operations|office|cell|mobile|phone|fax|direct)\b/;
const REACHES = /[a-z0-9]@[a-z0-9]|\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}/;
const NAME_ROW = /^[-~*\s]{0,3}[a-z][a-z.'-]{0,20}(?: [a-z][a-z.'-]{0,20}){0,3},?$/;

/** "2 boxes for", and the name on the next row. */
const LEADS_ON = /(?:[,&:-]|\b(?:to|for|by|from|with|and|or|of|the|a|attn|c\/o|at|in|on))$/;
/** Somebody who thought of something else after the thanks: "Actually hold off on the romex". */
const GOES_ON =
  /^(?:actually|oh|also|wait|one more|almost forgot|forgot|btw|by the way|hold off|scratch|cancel|never ?mind|nvm|please|pls|(?:can|could|will|do|did|are) (?:you|u|ya|i|we)|when|what|where|how|who|(?:(?:i|we) )?need|don'?t|make (?:it|that)|change|add)\b(?!.{0,80}(?:www\.|\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}))/;
/** "Need the invoice emailed to ap@harlan.example" has an address in it and is no business card. */
const ASKS = /\b(?:need|want|please|pls|send|forward|cc|copy|can you|could you|make sure|(?:invoices?|receipts?|statements?|quotes?|confirmations?) (?:to|e-?mailed|sent|goes?))\b(?=.{0,60}@)/;

const SHIPS_TO = /^(?:ship(?:ping)?|deliver(?:y)?|(?:job ?)?site|enviar|entregar)(?: (?:to|a|en))?(?: address)? ?[:=-]/;
const TOWN = /\b(?!po\b)[a-z]{2}\.? \d{5}(?:-\d{4})?$/;
/** Where the address below a "Ship to:" ends, which looks like a business card and is none. */
function shipToEnd(rows: TextRow[]): number {
  const label = rows.findLastIndex(({ text }) => SHIPS_TO.test(text));
  if (label < 0) return 0;
  const town = rows.slice(label, label + 5).findIndex(({ text }, i, block) => TOWN.test(text) && !block.slice(1, i + 1).some(({ opens }) => opens));
  return label + Math.max(town, 0) + 1;
}

const longest = 14;

const written = (raw: string, { start, end }: TextRow) => raw.slice(start, end).trim();
const LAST_WORD = /[a-z.]+(?=\W*$)/;
const mayBeName = ({ text }: TextRow) => NAME_ROW.test(text) && text.length < 50;

/** Finds where the signature starts and ends, as positions in the rows. `name` is the sender's. */
function signatureIn(raw: string, rows: TextRow[], { isItem, thing, asksAt, talks }: RowTests, name: string | null): [from: number, to: number] | null {
  /** What only a card says: how to reach somebody, their job, their trade. "Dorsey Electric" and "phone jacks" both have a word of that kind. */
  const isStrong = (row: TextRow) => {
    const { text } = row;
    if (CONTACT_MARK.test(text)) return true;
    return TITLE_MARK.test(text) && text.length < 70 && !/\d/.test(text) && (/\p{Lu}/u.test(written(raw, row)) || TITLE_MARK.test(LAST_WORD.exec(text)?.[0] ?? ""));
  };
  /**
   * Whether a row names goods that somebody wants. "Fan & Motor" above a phone
   * number is a company, and so is what stands between a name and a number.
   */
  const isGoods = (k: number) => {
    const named = thing(rows[k]);
    const below = rows[k + 1]?.opens === false ? rows[k + 1] : undefined;
    if (named === null || !below) return named !== null;
    if (named === "titled") return !isStrong(below);
    const above = k > 0 && !rows[k].opens ? rows[k - 1] : undefined;
    return !(CONTACT_MARK.test(below.text) && above && mayBeName(above) && thing(above) === null);
  };
  const firstName = name?.split(" ")[0];
  for (let i = 0; i < rows.length; i++) {
    const { text } = rows[i];
    const dashes = /^-{2,3}$/.test(text);
    const letters = text.replace(/[^a-z ]/g, "").trim();
    const signs = i > 0 && name !== null && (letters === name || (letters === firstName && rows[i].opens));
    if (!dashes && !signs && !SIGN_OFF.test(text) && !SENT_FROM.test(text)) continue;
    // "Sent from my iPhone 2 QO230": some phones send it all as one row.
    if (isItem(rows[i], !SENT_FROM.test(text))) continue;
    let j = i + 1;
    while (j < rows.length && j - i < longest && !isItem(rows[j], dashes) && !/^p\.?s\b/.test(rows[j].text) && !GOES_ON.test(rows[j].text) && !isGoods(j) && asksAt(rows[j]) < 0) j++;
    // "Need the following, thanks" stands above the list.
    if (j === rows.length) return [i, j];
    const goesOn = GOES_ON.test(rows[j].text);
    if ((goesOn && rows[j].opens) || (j > i + 1 && (goesOn || rows[j].opens || /^p\.?s\b/.test(rows[j].text)))) return [i, j];
  }
  // No sign-off: walk up from the bottom while the rows look like a card.
  let start = rows.length;
  let marks = 0;
  const top = shipToEnd(rows);
  while (start > top && rows.length - start < longest) {
    const row = rows[start - 1];
    const { text } = row;
    if (ASKS.test(text) || asksAt(row) >= 0 || isItem(row) || isGoods(start - 1) || /[?:]$/.test(text)) break;
    // "Mike Dorsey", "service manager": neither says anything to us.
    const isNamed = isPerson(written(raw, row)) || (isStrong(row) && !REACHES.test(text) && mayBeName(row));
    if (talks(row) && (!isNamed || /^will ?call$/.test(text))) break;
    if (isStrong(row)) marks++;
    else if (!mayBeName(row)) break;
    else {
      // A card starts with the name, and what stands above that is still the message.
      const below = rows[start];
      if (below && !isStrong(below) && isPerson(written(raw, below))) break;
      if (below?.opens && marks > 0 && !isPerson(written(raw, row))) break;
    }
    start--;
  }
  while (start < rows.length && marks > 0 && rows.length - start > marks + 3) start++;
  const isBullet = (row: TextRow | undefined) => row !== undefined && /^[-~]/.test(row.text);
  const signed = rows.length - start === 1 && /^[-~]\s?[a-z]+$/.test(rows[start].text) && !isBullet(rows[start - 1]);
  if (start < rows.length && (marks > 0 || signed)) return [start, rows.length];
  // "Mike" below an empty row, or below the end of a sentence.
  const [above, last] = rows.slice(-2);
  const isLast = last !== undefined && (last.opens || /[.!?]$/.test(above.text) || ((isItem(above) || thing(above) !== null) && !LEADS_ON.test(above.text))) && !/:$/.test(above.text);
  return isLast && isNameRow(written(raw, last)) && !isItem(last) ? [rows.length - 1, rows.length] : null;
}

/** Where the greeting ends that a row starts with, or 0. "Hey, need a fan motor" greets, and asks for one. */
function greetingIn(row: TextRow, { asksAt, thing, isItem, from }: RowTests): number {
  const { text } = row;
  const wish = asksAt(row);
  if (wish > 0 && GREETING.test(text.slice(0, wish).trimEnd())) return wish;
  // "Hi Renee, electrical tape", "hey 4 QO120"
  for (const greets of [TO_SOMEBODY, HELLO]) {
    const end = greets.exec(text)?.[0].length ?? text.length;
    if (end < text.length && [from(row, end)].some((rest) => thing(rest) !== null || isItem(rest, true))) return end;
  }
  return GREETING.test(text) ? text.length : 0;
}

function cut(raw: string, message: Message, tests: RowTests, name: string | null): Section {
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
    while (end < rows.length && (banner > 1 || !rows[end].opens) && !tests.isItem(rows[end]) && !tests.thing(rows[end])) end++;
    setAside(rows.slice(banner, end), banner > 1 ? "Disclaimer" : "Mail system notice");
    rows = [...rows.slice(0, banner), ...rows.slice(end)];
  }
  const greeted = rows.length > 0 ? greetingIn(rows[0], tests) : 0;
  if (greeted > 0) {
    const [first, ...rest] = rows;
    const isAll = greeted >= first.text.length;
    setAside([isAll ? first : { ...first, end: first.start + first.text.slice(0, greeted).trimEnd().length }], "Greeting");
    rows = isAll ? rest : [tests.from(first, greeted), ...rest];
  }
  const signed = signatureIn(raw, rows, tests, name && plain(name).replace(/[^a-z ]/g, ""));
  const signature = signed ? rows.slice(...signed) : [];
  setAside(signature, "Signature");
  return { ...message, aside, signature, request: signed ? [...rows.slice(0, signed[0]), ...rows.slice(signed[1])] : rows };
}

/** The messages of a document, each with its request told apart from the rest. `sender` wrote the first one. */
export const layOut = (raw: string, rows: TextRow[], tests: RowTests, sender: string | null): Section[] =>
  splitMessages(raw, rows).map((message, i) => cut(raw, message, tests, message.from?.name ?? (i === 0 ? sender : null)));
