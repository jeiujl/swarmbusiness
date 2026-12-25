/**
 * Puts right a word that is one slip away from one we know: "breakr",
 * "conector", "contacotr". Words are kept by what is left of them when one
 * letter is taken out, so a lookup never walks the whole vocabulary.
 */

const MIN = 4;
const MAX = 18;

const without = (word: string, i: number) => word.slice(0, i) + word.slice(i + 1);

/** One letter doubled, dropped, added or changed, or two swapped. Lower is likelier, 0 is not a slip. */
function slip(written: string, known: string): number {
  let i = 0;
  while (i < written.length && i < known.length && written[i] === known[i]) i++;
  if (written.length !== known.length) {
    const [more, less] = written.length > known.length ? [written, known] : [known, written];
    if (without(more, i) !== less) return 0;
    if (more[i] === more[i - 1] || more[i] === more[i + 1]) return 1;
    // "boxe", "cape": a letter at the very end is often another word altogether.
    return i === less.length ? 4 : 2;
  }
  const swapped = written[i] === known[i + 1] && written[i + 1] === known[i] && written.slice(i + 2) === known.slice(i + 2);
  if (swapped) return 1;
  if (written.slice(i + 1) !== known.slice(i + 1)) return 0;
  // A changed first letter, or any changed letter in a short word, makes too many real words.
  return i === 0 || written.length < 6 ? 0 : 3;
}

export class Speller {
  private readonly near = new Map<string, string[]>();
  private readonly answers = new Map<string, string | null>();

  constructor(vocabulary: Iterable<string>) {
    for (const word of vocabulary) {
      if (word.length < MIN || word.length > MAX || !/^[a-z]+$/.test(word)) continue;
      this.add(word, word);
      for (let i = 0; i < word.length; i++) if (word[i] !== word[i - 1]) this.add(without(word, i), word);
    }
  }

  private add(rest: string, word: string) {
    const words = this.near.get(rest);
    if (!words) this.near.set(rest, [word]);
    else words.push(word);
  }

  /** The one word this is most likely meant to be. Null when none is, or two are. */
  correct(written: string): string | null {
    if (written.length < MIN || written.length > MAX) return null;
    const known = this.answers.get(written);
    if (known !== undefined) return known;
    let best = Infinity;
    let answer: string | null = null;
    for (let i = -1; i < written.length; i++) {
      for (const word of this.near.get(i < 0 ? written : without(written, i)) ?? []) {
        const cost = slip(written, word);
        if (cost === 0 || cost > best || word === answer) continue;
        // Two equally likely words is no answer.
        answer = cost < best ? word : null;
        best = cost;
      }
    }
    if (this.answers.size > 5000) this.answers.clear();
    this.answers.set(written, answer);
    return answer;
  }
}
