import { hmacSha256, sameSecret } from "@/server/crypto";
import { ApiProblem } from "@/server/http/problem";

/**
 * Signed webhooks, the way Svix signs them for Resend and many others:
 * HMAC-SHA256 over the message id, the time it was sent and the exact body.
 */

const TOLERANCE_SECONDS = 5 * 60;

const refuse = (detail: string) => new ApiProblem("signature-invalid", detail);

/** Throws unless the body came from whoever holds the secret, a few minutes ago at the most. */
export function checkSvixSignature(secret: string, headers: Headers, body: string, now: Date): void {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signatures = headers.get("svix-signature");
  if (!id || !timestamp || !signatures) {
    throw refuse("The headers svix-id, svix-timestamp and svix-signature have to be there.");
  }
  const sentAt = /^\d{1,12}$/.test(timestamp) ? Number(timestamp) : NaN;
  if (!(Math.abs(now.getTime() / 1000 - sentAt) <= TOLERANCE_SECONDS)) {
    throw refuse("The message was signed more than five minutes from now by this server's clock.");
  }
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  const expected = hmacSha256(key, `${id}.${timestamp}.${body}`, "base64");
  // Several signatures while a secret is being replaced. One that fits is enough.
  const given = signatures.split(" ").flatMap((s) => (s.startsWith("v1,") ? [s.slice(3)] : []));
  if (!given.some((signature) => sameSecret(signature, expected))) {
    throw refuse("The body was not signed with the secret in RESEND_WEBHOOK_SECRET.");
  }
}
