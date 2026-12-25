import { deflateRawSync, inflateRawSync } from "node:zlib";

/* Shared links seen from the outside: taking one apart, and making ones the site never would. */

/** What someone would find if they took a link apart themselves. */
export const inside = (data: string) => inflateRawSync(Buffer.from(data.slice(1), "base64url")).toString("utf8");

/** A link holding anything at all, sensible or not. */
export const forge = (value: unknown) =>
  `1${deflateRawSync(Buffer.from(typeof value === "string" ? value : JSON.stringify(value))).toString("base64url")}`;

/** A Wednesday in March, the way links write it down. */
export const SENT_ON = Date.UTC(2026, 2, 11) / 86_400_000;

/** A link someone might be sent: dinner for four, booked. */
export const DINNER_LINK = `/s/${forge([SENT_ON, 0, "otter4729", [0, "Book it"]])}`;
