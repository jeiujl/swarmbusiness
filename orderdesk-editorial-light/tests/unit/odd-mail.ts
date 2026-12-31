import { runEngine } from "@/lib/engine";
import type { OrderLine } from "@/lib/types";
import type { OddMail } from "../fixtures/odd-mail";

/** Holds what the engine makes of an odd message against what a person at the counter would write down. */

/** Local time, so "Thursday" has one right answer. */
const ARRIVED = new Date("2027-01-12T10:30").toISOString();

interface Wanted {
  words: string;
  /** Any of these is right. Null stands for something we do not carry. */
  items: (string | null)[];
  qty: number;
  mayAsk: boolean;
}

function wantedIn(entry: string): Wanted {
  const at = entry.lastIndexOf("*");
  const mayAsk = entry.startsWith("?");
  const item = entry.slice(mayAsk ? 1 : 0, at);
  const missing = item.startsWith("NC:");
  return { words: entry, items: missing ? [null] : item.split("|"), qty: Number(entry.slice(at + 1)), mayAsk: mayAsk || missing };
}

const isAsked = ({ band, issues }: OrderLine) => band === "low" || band === "none" || issues.some(({ severity }) => severity !== "info");
const shown = ({ match, qty, source }: OrderLine) => `${qty} ${match?.skuId ?? "of something"} from "${source.text.replace(/\s+/g, " ").slice(0, 60)}"`;

export interface OddReading {
  /** Lines with the right item and count. */
  right: number;
  /** Right, and held with a question nobody at the counter would ask. */
  doubted: string[];
  /** Wrong, and nothing says so. */
  wrong: string[];
  /** Wanted, and there is no line, no question and no remark about it. */
  lost: string[];
  /** Not wanted, and on the order without a question. */
  invented: string[];
}

export function readOddMail({ id, text, want }: OddMail): OddReading {
  const { lines, remarks } = runEngine({ text, receivedAt: ARRIVED });
  const free = lines.filter((line) => !("leftOff" in line && line.leftOff));
  const take = (fits: (line: OrderLine) => boolean): OrderLine | null => {
    const at = free.findIndex(fits);
    return at < 0 ? null : free.splice(at, 1)[0];
  };
  const isOne = ({ items }: Wanted, line: OrderLine) => items.includes(line.match?.skuId ?? null);

  // The exact ones first, so that a line half right takes nothing from another.
  const pairs = want.map(wantedIn).map((wanted) => ({ wanted, line: take((line) => isOne(wanted, line) && line.qty === wanted.qty) }));
  const reading: OddReading = { right: 0, doubted: [], wrong: [], lost: [], invented: [] };
  const say = (words: string) => `${id}: ${words}`;
  const missing: Wanted[] = [];
  for (const { wanted, line } of pairs) {
    if (line) {
      reading.right++;
      if (isAsked(line) && !wanted.mayAsk) reading.doubted.push(say(`${shown(line)}. ${line.issues.find(({ severity }) => severity !== "info")?.message ?? ""}`));
      continue;
    }
    const near = take((other) => isOne(wanted, other));
    if (!near) missing.push(wanted);
    else if (!isAsked(near)) reading.wrong.push(say(`${shown(near)}, wanted ${wanted.words}`));
  }
  reading.invented = free.filter((line) => !isAsked(line)).map((line) => say(shown(line)));
  // A question about something else, or a remark, is where a person will find out.
  const open = free.filter(isAsked).length + remarks.filter(({ topic }) => topic === "goods").length;
  reading.lost = missing.slice(open).map(({ words }) => say(words));
  return reading;
}

export function readAll(mail: OddMail[]): OddReading {
  const all = mail.map(readOddMail);
  const each = (field: "doubted" | "wrong" | "lost" | "invented") => all.flatMap((one) => one[field]);
  return { right: all.reduce((sum, { right }) => sum + right, 0), doubted: each("doubted"), wrong: each("wrong"), lost: each("lost"), invented: each("invented") };
}
