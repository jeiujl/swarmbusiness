import type { E164, OptOutKeyword } from "./types";

/** North American numbers have a fixed length. Elsewhere anything from 8 to 15 digits goes. */
const WHOLE = /^\+(?:1[2-9]\d{2}[2-9]\d{6}|[2-9]\d{7,14})$/;
const NORTH_AMERICAN = /^1?([2-9]\d{2}[2-9]\d{6})$/;

/**
 * Reads a phone number however it was typed: "+1 416-555-0127", "(416) 555-0127". Without a country
 * code it is taken for North American. Null when nobody could dial it.
 */
export function toE164(typed: string): E164 | null {
  const digits = typed.replace(/[\s().-]/g, "");
  const local = NORTH_AMERICAN.exec(digits)?.[1];
  const number = local ? `+1${local}` : digits;
  return WHOLE.test(number) ? (number as E164) : null;
}

/** "416-•••-••27". The only form that reaches a browser or a log. */
export function maskNumber(number: E164): string {
  const area = number.startsWith("+1") ? number.slice(2, 5) : "•••";
  return `${area}-•••-••${number.slice(-2)}`;
}

const OPT_OUT_WORDS: Record<OptOutKeyword, readonly string[]> = {
  stop: ["stop", "stopall", "unsubscribe", "cancel", "end", "quit", "revoke", "optout", "arret"],
  start: ["start", "unstop"],
  help: ["help", "info"],
};

/**
 * Whether a whole text is one of the words carriers act on, in any case and with any punctuation.
 * "Please stop texting me" is not one. Reading that is up to the conversation.
 */
export function optOutWord(body: string): OptOutKeyword | null {
  const word = body
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();
  const found = Object.entries(OPT_OUT_WORDS).find(([, words]) => words.includes(word));
  return found ? (found[0] as OptOutKeyword) : null;
}
