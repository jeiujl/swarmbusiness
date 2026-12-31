import { DEMO_BOOK } from "@/lib/book";
import { runEngine } from "@/lib/engine";
import type { OrderLine } from "@/lib/types";

/** What the tests of the engine read requests with. A Tuesday morning. */
export const read = (text: string, from: { name: string; email?: string } | null = null) =>
  runEngine({ text, from, receivedAt: "2027-01-12T16:30:00.000Z" }, DEMO_BOOK);

const nameOf = ({ match }: OrderLine) => (match ? (DEMO_BOOK.sku(match.skuId)?.mpn ?? match.skuId) : "?");

const short = (line: OrderLine) => `${line.qty} ${nameOf(line)}`;
/** What they still want. Struck lines have a list of their own. */
const wanted = (text: string) => read(text).lines.filter(({ leftOff }) => !leftOff);

/** The lines the short way: "12 QO120", and "2 ?" for two of something we do not know. */
export const linesOf = (text: string) => wanted(text).map(short);

/** What their own words took off, and which words: "2 QO230 taken-back: scratch that". */
export const struckOf = (text: string) => read(text).lines.flatMap((line) => (line.leftOff ? [`${short(line)} ${line.leftOff.how}: ${line.leftOff.text}`] : []));

/** What we hand on to a person, as "topic: words". */
export const remarksOf = (text: string) => read(text).remarks.map(({ topic, start, end }) => `${topic}: ${text.slice(start, end)}`);

/** Codes of the issues that ask somebody to look, line by line. */
export const checksOf = (text: string) => wanted(text).map(({ issues }) => issues.filter(({ severity }) => severity !== "info").map(({ code }) => code));
