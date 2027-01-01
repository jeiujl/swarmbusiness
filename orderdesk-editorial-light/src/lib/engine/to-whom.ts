import type { TextRow } from "@/lib/engine/rows";
import { plain } from "@/lib/engine/text";
import type { Ours, Span } from "@/lib/types";

/** Whom a message speaks to, and whom the goods are for. Names are no goods. */

const firstNames = (people: string[]) => people.map((name) => plain(name).split(" ")[0]).filter((name) => name.length > 1);

/** "Renee, need 2 of these": one of us, by name and without a hello. */
export function spokenTo([first]: TextRow[], ours: Ours | undefined): Span[] {
  const name = first && /^([a-z]{2,20})(?= ?[,:!]| - | need| can | please| pls| send)/.exec(first.text)?.[1];
  return name && firstNames(ours?.people ?? []).includes(name) ? [{ start: first.start, end: first.start + name.length }] : [];
}

const ATTENTION = /^\W{0,3}(?:attn|attention|att)\b\.?\s?[:.-]?\s{0,3}([a-z][a-z.' -]{1,40})$/;

/** "Attn: Tina": who gets the boxes, unless that is one of us or the one who writes. */
export function attentionOf(rows: TextRow[], ours: Ours | undefined, contact: string | null): Span[] {
  const known = firstNames([...(ours?.people ?? []), ...(contact ? [contact] : [])]);
  return rows.filter(({ text }) => {
    const name = ATTENTION.exec(text)?.[1];
    return name !== undefined && !known.includes(name.split(" ")[0]);
  });
}
