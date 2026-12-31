import { z } from "zod";
import { env } from "@/server/env";
import { MB } from "@/server/http/body";
import { ApiProblem } from "@/server/http/problem";
import { call, isPassing, itSaid, jsonOf, NobodyKnows, type Answer } from "@/server/outbound/http";

/** Resend's HTTP API: sending mail, and reading mail that came in. */

const SERVICE = "The email service";

const Refusal = z.object({ name: z.string().nullish(), message: z.string() });

/** The first message under the same key is still on its way. */
const STILL_SENDING = "concurrent_idempotent_requests";
/** There was a message under this key, and it was not quite this one. */
const SENT_OTHERWISE = "invalid_idempotent_request";

function refused(answer: Answer): ApiProblem {
  const { status, unsure } = answer;
  if (isPassing(status)) {
    return new (unsure ? NobodyKnows : ApiProblem)("service-unreachable", `${SERVICE} is not taking calls right now (status ${status}).`);
  }
  const said = Refusal.safeParse(jsonOf(answer));
  if (said.data?.name === STILL_SENDING) {
    return new NobodyKnows("service-unreachable", `${SERVICE} is still busy with the first try. Try again in a minute.`);
  }
  const words = said.success ? itSaid(said.data.message) : "";
  return new (unsure || said.data?.name === SENT_OTHERWISE ? NobodyKnows : ApiProblem)(
    "service-refused",
    status === 401 || status === 403
      ? `${SERVICE} did not accept RESEND_API_KEY for this.${words}`
      : `${SERVICE} refused the call (status ${status}).${words}`,
    { extra: { serviceStatus: status } },
  );
}

async function resend<S extends z.ZodType>(
  path: string,
  schema: S,
  { body, idempotencyKey, signal }: { body?: string; idempotencyKey?: string; signal?: AbortSignal } = {},
): Promise<z.output<S>> {
  const { RESEND_API_URL, RESEND_API_KEY } = env();
  const answer = await call({
    service: SERVICE,
    url: `${RESEND_API_URL.replace(/\/+$/, "")}${path}`,
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body,
    timeoutMs: 15_000,
    signal,
    // Reading is always safe to repeat. Sending is, because of its key.
    retries: body === undefined || idempotencyKey ? 2 : 0,
    maxBytes: 20 * MB,
  });
  if (answer.status < 200 || answer.status > 299) throw refused(answer);
  const read = schema.safeParse(jsonOf(answer));
  if (!read.success) {
    throw new NobodyKnows("service-refused", `${SERVICE} sent an answer we cannot read.`);
  }
  return read.data;
}

/* ------------------------------------------------------------------ */
/* Sending                                                             */
/* ------------------------------------------------------------------ */

export interface OutgoingEmail {
  from: string;
  to: string[];
  cc: string[];
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  attachments: { filename: string; bytes: Uint8Array }[];
}

/** The key makes a repeat harmless: within a day, the same key sends one message. */
export async function sendEmail(email: OutgoingEmail, idempotencyKey: string): Promise<{ id: string }> {
  const { from, to, cc, replyTo, subject, text, html, attachments } = email;
  return resend("/emails", z.object({ id: z.string() }), {
    idempotencyKey,
    body: JSON.stringify({
      from,
      to,
      ...(cc.length > 0 ? { cc } : {}),
      reply_to: replyTo,
      subject,
      text,
      html,
      attachments: attachments.map(({ filename, bytes }) => ({
        filename,
        content: Buffer.from(bytes).toString("base64"),
      })),
    }),
  });
}

/* ------------------------------------------------------------------ */
/* Receiving                                                           */
/* ------------------------------------------------------------------ */

const addresses = z.array(z.string()).nullish().transform((list) => list ?? []);

/** What the webhook delivers. It names the message; the text has to be fetched. */
export const InboundEvent = z
  .object({
    type: z.string().meta({ description: "Only email.received is acted on" }),
    created_at: z.string().optional(),
    data: z
      .object({
        email_id: z.string().optional(),
        to: addresses,
        cc: addresses,
        bcc: addresses,
        received_for: addresses,
      })
      .meta({ description: "Names the message. Its text and attachments are fetched afterwards." }),
  })
  .meta({ id: "InboundEmailEvent", description: "The body Resend signs and sends" });

const ReceivedEmail = z.object({
  from: z.string(),
  subject: z.string().nullish(),
  text: z.string().nullish(),
  html: z.string().nullish(),
  created_at: z.string().nullish(),
  authentication: z.object({ dmarc: z.string().nullish() }).nullish(),
});
export type ReceivedEmail = z.output<typeof ReceivedEmail>;

export const receivedEmail = (id: string, signal?: AbortSignal): Promise<ReceivedEmail> =>
  resend(`/emails/receiving/${encodeURIComponent(id)}`, ReceivedEmail, { signal });

const ReceivedAttachment = z.object({
  id: z.string(),
  filename: z.string().nullish(),
  size: z.number().nullish(),
  content_type: z.string().nullish(),
  content_disposition: z.string().nullish(),
  download_url: z.string(),
});
export type ReceivedAttachment = z.output<typeof ReceivedAttachment>;

const AttachmentList = z.object({ data: z.array(ReceivedAttachment), has_more: z.boolean().nullish() });

/** The most the service lists at once. */
export const MOST_LISTED = 100;

export const receivedAttachments = (id: string, signal?: AbortSignal): Promise<z.output<typeof AttachmentList>> =>
  resend(`/emails/receiving/${encodeURIComponent(id)}/attachments?limit=${MOST_LISTED}`, AttachmentList, { signal });

/** The bytes of an attachment, from the signed address that came with it. */
export async function download(
  { download_url }: ReceivedAttachment,
  maxBytes: number,
  signal?: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  const address = new URL(download_url);
  const own = new URL(env().RESEND_API_URL);
  if (address.protocol !== "https:" && address.origin !== own.origin) {
    throw new ApiProblem("service-refused", `${SERVICE} gave an attachment address that is not https.`);
  }
  const answer = await call({
    service: SERVICE,
    url: address.href,
    timeoutMs: 15_000,
    signal,
    retries: 1,
    maxBytes,
    followRedirects: true,
  });
  if (answer.status !== 200) throw refused(answer);
  return answer.bytes;
}
