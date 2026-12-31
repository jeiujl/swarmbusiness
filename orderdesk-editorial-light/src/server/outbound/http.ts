import { collect, sizeLabel } from "@/server/http/body";
import { ApiProblem } from "@/server/http/problem";

/** Calls to other services: always with a time limit, and never reading more than was asked for. */

export interface Outgoing {
  /** As it starts a sentence: "The email service". */
  service: string;
  url: string;
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs: number;
  /** Gives up at once when this does, and does not try again. */
  signal?: AbortSignal;
  /** Tries after the first, when there was no answer, a 429 or a 5xx. Only for calls that are safe to repeat. */
  retries?: number;
  maxBytes: number;
  /** For a service whose status says it all. An answer too long or too slow to read comes back empty. */
  statusIsEnough?: boolean;
  /** Off by default, so that a signed body or a key is never passed on to another address. */
  followRedirects?: boolean;
}

export interface Answer {
  status: number;
  headers: Headers;
  bytes: Uint8Array<ArrayBuffer>;
  /** The service may have acted on this try, or on one before it, whatever it says now. */
  unsure: boolean;
}

/** The service may have acted on the call, and nobody here knows. */
export class NobodyKnows extends ApiProblem {}

/**
 * What the system says when there was no connection to send anything over. Only then,
 * and without a certificate we accept, is it certain that nothing was acted on.
 */
const NO_CONNECTION = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
]);
/** The line was dropped before the call went over it, because the other side could not prove who it is. */
const isUntrusted = (code: string): boolean =>
  /^(CERT_|ERR_TLS_CERT_|UNABLE_TO_GET_|UNABLE_TO_VERIFY_LEAF_SIGNATURE$|DEPTH_ZERO_SELF_SIGNED_CERT$|SELF_SIGNED_CERT_IN_CHAIN$)/.test(code);
const BROKEN_OFF = new Set(["ECONNRESET", "EPIPE", "UND_ERR_SOCKET"]);

function unanswered(service: string, timeoutMs: number, error: unknown): ApiProblem {
  const { name, cause } = error instanceof Error ? error : { name: "", cause: null };
  if (name === "TimeoutError") {
    return new NobodyKnows("service-unreachable", `${service} did not answer within ${timeoutMs / 1000} seconds.`);
  }
  const code = String((cause as { code?: unknown } | null | undefined)?.code);
  if (isUntrusted(code)) return new ApiProblem("service-unreachable", `${service}'s certificate was not accepted.`);
  const Kind = NO_CONNECTION.has(code) ? ApiProblem : NobodyKnows;
  return new Kind(
    "service-unreachable",
    BROKEN_OFF.has(code) ? `${service} broke off without an answer.` : `${service} could not be reached.`,
  );
}

export const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Statuses that say "not now" rather than "no". */
export const isPassing = (status: number): boolean =>
  status === 408 || status === 425 || status === 429 || status >= 500;

/** A 4xx is the service's own word that it did nothing. Except 408: it may have had enough of the call by then. */
const saysNo = (status: number): boolean => status >= 400 && status < 500 && status !== 408;

const isDone = (status: number): boolean => status >= 200 && status < 300;

/** How long the service asks us to stay away, within reason. */
function waitFor(answer: Answer | null, attempt: number): number {
  const asked = Number(answer?.headers.get("retry-after"));
  return Math.min(asked > 0 ? asked * 1000 : 300 * 4 ** attempt, 4000);
}

async function once({
  service,
  url,
  method = "GET",
  headers,
  body,
  timeoutMs,
  signal,
  maxBytes,
  statusIsEnough = false,
  followRedirects = false,
}: Outgoing): Promise<Omit<Answer, "unsure">> {
  let bytes: Uint8Array<ArrayBuffer> | null;
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body,
      redirect: followRedirects ? "follow" : "manual",
      cache: "no-store",
      // Covers reading the answer as well as waiting for it.
      signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(signal ? [signal] : [])]),
    });
    const reading = collect(response.body, maxBytes);
    bytes = statusIsEnough ? ((await reading.catch(() => null)) ?? new Uint8Array(0)) : await reading;
  } catch (error) {
    throw unanswered(service, timeoutMs, error);
  }
  if (!bytes) {
    throw new NobodyKnows("service-refused", `${service} sent more than ${sizeLabel(maxBytes)}.`);
  }
  return { status: response.status, headers: response.headers, bytes };
}

/** One call, tried again where that is allowed. Whatever status comes back is the caller's to judge. */
export async function call(outgoing: Outgoing): Promise<Answer> {
  const { retries = 0, signal } = outgoing;
  let unsure = false;
  for (let attempt = 0; ; attempt++) {
    const isLast = () => attempt >= retries || signal?.aborted;
    let answer: Answer | null = null;
    try {
      const { status, ...rest } = await once(outgoing);
      unsure ||= !saysNo(status) && !isDone(status);
      answer = { status, ...rest, unsure };
      if (!isPassing(status) || isLast()) return answer;
    } catch (error) {
      if (!(error instanceof ApiProblem)) throw error;
      unsure ||= error instanceof NobodyKnows;
      if (error.code !== "service-unreachable" || isLast()) {
        throw unsure ? new NobodyKnows(error.code, error.detail, error.more) : error;
      }
    }
    await pause(waitFor(answer, attempt));
  }
}

export const textOf = (answer: Answer): string => new TextDecoder().decode(answer.bytes);

/** The answer as JSON, or null when it is something else. */
export function jsonOf(answer: Answer): unknown {
  try {
    return JSON.parse(textOf(answer));
  } catch {
    return null;
  }
}

/** Another service's words, cut down to one plain line that is fit to repeat. */
export const quoted = (text: string, max = 300): string =>
  text
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, " ")
    .trim()
    .slice(0, max);

/** To put behind a sentence of ours: " It said: The domain is not verified." */
export function itSaid(words: string): string {
  const text = quoted(words);
  if (!text) return "";
  return ` It said: ${text}${/[.!?]$/.test(text) ? "" : "."}`;
}
