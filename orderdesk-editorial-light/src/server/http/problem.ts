/**
 * Everything that can go wrong, as RFC 9457 problem documents.
 *
 * The code is what a program should look at: it never changes once it is out.
 * The detail is for the person reading the program's log. This table is also
 * the error reference on the Connections page and in the OpenAPI document.
 */

interface Kind {
  status: number;
  title: string;
  /** What to do about it. */
  fix: string;
}

export const PROBLEMS = {
  "malformed-request": {
    status: 400,
    title: "The request could not be read",
    fix: "Check that the body is valid JSON, and that the address and the headers are well formed.",
  },
  "key-missing": {
    status: 401,
    title: "No API key",
    fix: "Send the header Authorization: Bearer, followed by your key.",
  },
  "key-invalid": {
    status: 401,
    title: "The API key was not accepted",
    fix: "The key is mistyped, revoked or expired. Make a new one with npm run api:key.",
  },
  "signature-invalid": {
    status: 401,
    title: "The signature does not match",
    fix: "Check the signing secret and the clock of the server, and pass the body on unchanged.",
  },
  "scope-missing": {
    status: 403,
    title: "The key may not do this",
    fix: "Use a key with the scope named in the detail.",
  },
  "manager-required": {
    status: 403,
    title: "Only a manager can do this",
    fix: "Use a manager's key, or name the manager in the OrderDesk-Person header.",
  },
  "not-found": {
    status: 404,
    title: "Not found",
    fix: "Check the id. A record of another organization is reported the same way.",
  },
  "method-not-allowed": {
    status: 405,
    title: "That method does not exist here",
    fix: "The Allow header lists the methods this address answers.",
  },
  "order-not-ready": {
    status: 409,
    title: "The order still needs a person",
    fix: "Look at readiness in the answer: it lists the lines and what they wait for.",
  },
  "order-approved": {
    status: 409,
    title: "The order is already approved",
    fix: "Reopen it with POST /orders/{orderId}/revise before changing it.",
  },
  "order-closed": {
    status: 409,
    title: "The order was closed without a quote",
    fix: "Reopen it with POST /orders/{orderId}/revise before changing it.",
  },
  "order-open": {
    status: 409,
    title: "The order is still open",
    fix: "Only an approved or closed order can be reopened. This one can be changed as it is.",
  },
  "exception-not-needed": {
    status: 409,
    title: "The price does not need a manager",
    fix: "It clears the floor. Set it with PATCH /orders/{orderId}/lines/{lineId}.",
  },
  "exception-answered": {
    status: 409,
    title: "That ask is no longer open",
    fix: "The detail says why. Read the order, and ask again with POST /orders/{orderId}/exceptions if the price is still needed.",
  },
  "quote-number-taken": {
    status: 409,
    title: "Another quote has this number",
    fix: "Send it again under the number in nextId. Without one it is another state of the same quote: read that with GET /quotes/{quoteId}.",
  },
  "quote-lost": {
    status: 409,
    title: "The quote was lost",
    fix: "Revise the order to put it back in play, then try again.",
  },
  "quote-expired": {
    status: 409,
    title: "The quote has expired",
    fix: "Revise the order. Approving it again gives it today's prices and a new date.",
  },
  "quote-revised": {
    status: 409,
    title: "The quote has a newer revision",
    fix: "Read it with GET /quotes/{quoteId}, and use the revision you find there.",
  },
  "address-taken": {
    status: 409,
    title: "That is already in use",
    fix: "Choose another one.",
  },
  "key-in-use": {
    status: 409,
    title: "The key is the one making this call",
    fix: "Make a new key first, then revoke this one with it.",
  },
  "idempotency-key-reused": {
    status: 409,
    title: "The idempotency key was used for something else",
    fix: "Use a new key for every new call, and the same one only to repeat a call unchanged.",
  },
  "idempotency-key-busy": {
    status: 409,
    title: "The first call with this key is still running",
    fix: "Wait as long as Retry-After says and repeat the call.",
  },
  "changed-meanwhile": {
    status: 409,
    title: "Someone else changed this at the same moment",
    fix: "Read it again, then repeat the change if it still makes sense.",
  },
  "too-large": {
    status: 413,
    title: "The request is too large",
    fix: "Send less at a time. The detail says how much is accepted.",
  },
  "unsupported-type": {
    status: 415,
    title: "That content type is not accepted here",
    fix: "Send one of the types named in the detail.",
  },
  "validation-failed": {
    status: 422,
    title: "Something in the request is not right",
    fix: "Every problem is listed under errors, with the path to the field.",
  },
  "document-unreadable": {
    status: 422,
    title: "The document could not be read",
    fix: "The detail says why. A scan can be read with POST /transcribe when that is connected.",
  },
  "rate-limited": {
    status: 429,
    title: "Too many requests",
    fix: "Wait as long as Retry-After says. The RateLimit headers show what is left.",
  },
  "internal-error": {
    status: 500,
    title: "Something went wrong on our side",
    fix: "The detail says what was changed or sent before it failed. Look at that first, then try again, and quote the request id if it keeps happening.",
  },
  misconfigured: {
    status: 500,
    title: "The server is not set up correctly",
    fix: "The server's log names the setting and what is wrong with it.",
  },
  "not-configured": {
    status: 501,
    title: "This is not connected yet",
    fix: "Set the variables named under missing and restart the server.",
  },
  "service-refused": {
    status: 502,
    title: "The other service did not do it",
    fix: "The detail says what it objected to, or what was wrong with its answer. Repeating the call unchanged will not help.",
  },
  "service-unreachable": {
    status: 504,
    title: "The other service did not answer",
    fix: "Try again in a minute with the same Idempotency-Key.",
  },
  "database-unavailable": {
    status: 503,
    title: "The database did not answer",
    fix: "The detail says what was changed or sent before that. Try again shortly, with the same Idempotency-Key.",
  },
} as const satisfies Record<string, Kind>;

export type ProblemCode = keyof typeof PROBLEMS;

export interface FieldError {
  /** "lines[0].qty", or empty when it is about the whole body. */
  path: string;
  message: string;
}

interface More {
  errors?: FieldError[];
  /** Settings that still have to be made. */
  missing?: string[];
  /** Anything else a program could act on. */
  extra?: Record<string, unknown>;
  headers?: Record<string, string>;
}

/** Throw this anywhere under a handler to answer with a problem document. */
export class ApiProblem extends Error {
  readonly status: number;

  constructor(
    readonly code: ProblemCode,
    readonly detail: string,
    readonly more: More = {},
  ) {
    super(`${code}: ${detail}`);
    this.name = "ApiProblem";
    this.status = PROBLEMS[code].status;
  }

  toResponse(requestId: string): Response {
    const { errors, missing, extra, headers } = this.more;
    const body = {
      type: `/connections#error-${this.code}`,
      title: PROBLEMS[this.code].title,
      status: this.status,
      code: this.code,
      detail: this.detail,
      requestId,
      ...(errors ? { errors } : {}),
      ...(missing ? { missing } : {}),
      ...extra,
    };
    return new Response(JSON.stringify(body), {
      status: this.status,
      headers: {
        ...headers,
        "Content-Type": "application/problem+json",
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    });
  }
}

export const notFound = (what: string): ApiProblem =>
  new ApiProblem("not-found", `There is no ${what} with that id.`);
