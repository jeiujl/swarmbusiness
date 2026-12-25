import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const sha256 = (value: string | Uint8Array): string =>
  createHash("sha256").update(value).digest("hex");

/** Compares two secrets in the same time wherever they differ, and whatever their lengths. */
export function sameSecret(a: string, b: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export const hmacSha256 = (
  secret: string | Uint8Array,
  message: string,
  encoding: "hex" | "base64",
): string => createHmac("sha256", secret).update(message).digest(encoding);
