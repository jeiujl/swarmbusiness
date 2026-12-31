/** Words from two places in one sentence, or one after the other, with one mark at the end of each. */

/** "One order takes up to 1,500" and the same with a full stop both end in one. */
export function ended(words: string): string {
  const whole = words.trim();
  return /[.!?]$/.test(whole) ? whole : `${whole}.`;
}

/** What is said aloud about a change: what happened, then the rest. The last one stays as it was written. */
export function sentences(...said: (string | null | undefined | false)[]): string {
  const all = said.filter((one): one is string => Boolean(one));
  return all.map((one, i) => (i < all.length - 1 ? ended(one) : one)).join(" ");
}

/** Their own words at the end of a sentence of ours: “please cancel PO 4471”. */
export function saidAtTheEnd(words: string): string {
  const said = words.trim();
  return /[!?]$/.test(said) ? `“${said}”` : `“${said.replace(/[\s.,;:]+$/, "")}”.`;
}
