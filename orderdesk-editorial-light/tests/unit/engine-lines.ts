import { DEMO_BOOK } from "@/lib/book";
import { runEngine } from "@/lib/engine";
import type { OrderLine } from "@/lib/types";

/** What the tests of the engine read requests with. A Tuesday morning. */
export const read = (text: string, from: { name: string; email?: string } | null = null) =>
  runEngine({ text, from, receivedAt: "2027-01-12T16:30:00.000Z" }, DEMO_BOOK);

const nameOf = ({ match }: OrderLine) => (match ? (DEMO_BOOK.sku(match.skuId)?.mpn ?? match.skuId) : "?");

/** The lines the short way: "12 QO120", and "2 ?" for two of something we do not know. */
export const linesOf = (text: string) => read(text).lines.map((line) => `${line.qty} ${nameOf(line)}`);

/** Codes of the issues that ask somebody to look, line by line. */
export const checksOf = (text: string) => read(text).lines.map(({ issues }) => issues.filter(({ severity }) => severity !== "info").map(({ code }) => code));
