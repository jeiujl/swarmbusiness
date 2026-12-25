/**
 * How long a text really is. Phone companies cut a text into segments and charge for each one. A single
 * character from outside their short alphabet more than halves what a segment holds.
 */

/** The alphabet that travels without a penalty (GSM 03.38). */
const PLAIN = /[\w \r\n@£$¥èéùìòÇØøÅåΔΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\[\]~|€]/;
/** These are in it, but take up two places. */
const TAKES_TWO = /[\^{}\\[\]~|€]/g;

const HOLDS = { plain: { alone: 160, joined: 153 }, other: { alone: 70, joined: 67 } } as const;

export interface TextLength {
  characters: number;
  segments: number;
  /** What a one-segment text could hold, given the characters in this one: 160 or 70. */
  room: number;
  /** The characters that made segments shorter, each once. Usually empty. */
  costly: string[];
}

/** Curly quotes and apostrophes go out as straight ones, so they cost nothing. */
const asSent = (text: string) => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

export function measureText(text: string): TextLength {
  const sent = asSent(text);
  // Whole characters, so a wrench emoji is one entry and not two broken halves.
  const costly = [...new Set([...sent].filter((character) => !PLAIN.test(character)))];
  const plain = costly.length === 0;
  const characters = sent.length + (plain ? (sent.match(TAKES_TWO)?.length ?? 0) : 0);
  const { alone, joined } = plain ? HOLDS.plain : HOLDS.other;
  return {
    characters,
    segments: characters <= alone ? 1 : Math.ceil(characters / joined),
    room: alone,
    costly,
  };
}
