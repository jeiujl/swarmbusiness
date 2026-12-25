import { randomBytes } from "node:crypto";

/** Letters and digits that cannot be taken for one another when read aloud. */
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
const LETTERS_AND_DIGITS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export type IdPrefix = "org" | "key" | "doc" | "ord" | "exc" | "msg" | "eml" | "dlv" | "req";

/** "ord_7k2m9x4qd0vfw3h8c1tn": 100 random bits, so one id says nothing about another. */
export function newId(prefix: IdPrefix): string {
  const letters = Array.from(randomBytes(20), (byte) => ALPHABET[byte % 32]);
  return `${prefix}_${letters.join("")}`;
}

/** 43 letters and digits, about 256 random bits, that select with one double click. */
export function newToken(prefix: "od_live_" | "od_test_"): string {
  let token = "";
  while (token.length < 43) {
    for (const byte of randomBytes(64)) {
      // 248 is the largest multiple of 62 that fits a byte; the rest would favour some letters.
      if (byte < 248 && token.length < 43) token += LETTERS_AND_DIGITS[byte % 62];
    }
  }
  return prefix + token;
}
