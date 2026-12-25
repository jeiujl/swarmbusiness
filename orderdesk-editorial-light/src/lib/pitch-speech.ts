import { count, duration, money, moneyWhole } from "@/lib/format";
import type { Part } from "@/lib/pitch-cast";
import type { Sku } from "@/lib/types";

/** Facts the way people say them out loud. */

const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** "three", "14" */
export const few = (n: number): string => SMALL[n] ?? count(n);

/** "one line", "three lines" */
export const several = (n: number, one: string, many = `${one}s`): string => `${few(n)} ${n === 1 ? one : many}`;

/** $38.50, and $40 rather than $40.00. */
export const dollars = (value: number): string => (Number.isInteger(value) ? moneyWhole(value) : money(value));

const LETTERS = /\b(ac|co|gfci|hid|iec|led|mc|nm|pvc|uf|usb|v)\b/g;

/** The number when it can be said, else the kind of thing it is: "Square D QO120", "Southwire NM cable". */
export const called = ({ brand, mpn, kind }: Sku): string =>
  `${brand} ${mpn.length <= 10 ? mpn : kind.replace(LETTERS, (word) => word.toUpperCase())}`;

/** How it came in: "an email". */
export const sentAs = ({ channel, scan }: Part): string =>
  scan ? "a scanned sheet" : { email: "an email", pdf: "a PDF", text: "a text message" }[channel];

/** "Carla at Dorsey Mechanical" */
export const sender = ({ first, customer }: Part): string => (customer ? `${first} at ${customer}` : first);

/** "two minutes", "a minute and a half", "40 seconds": near enough to say. */
export function took(seconds: number): string {
  if (seconds < 60) return duration(seconds);
  const halves = Math.round(seconds / 30);
  const whole = Math.floor(halves / 2);
  if (halves % 2 === 0) return several(whole, "minute");
  return whole === 1 ? "a minute and a half" : `${few(whole)} and a half minutes`;
}

/** "two minutes", "a minute and a half", "2.2 minutes" */
export const minutes = (n: number): string => (n >= 1 && Number.isInteger(n * 2) ? took(n * 60) : `${n} minutes`);

/** For a word like "three" at the start of a sentence. */
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
