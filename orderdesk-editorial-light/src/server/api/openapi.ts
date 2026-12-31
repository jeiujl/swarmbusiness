import { z } from "zod";
import { OPERATIONS } from "@/server/api/operations";
import { Quote } from "@/server/api/schemas";
import { PERSON_HEADER } from "@/server/http/auth";
import { sizeLabel } from "@/server/http/body";
import { IDEMPOTENCY_HEADER } from "@/server/http/idempotency";
import type { Access, Operation, Tag } from "@/server/http/operation";
import { PROBLEMS, type ProblemCode } from "@/server/http/problem";

/**
 * The OpenAPI 3.1 document, written from the operations themselves. The schemas
 * in it are the ones requests are checked against and, while testing, answers
 * as well.
 */

type Json = null | boolean | number | string | Json[] | { [key: string]: Json | undefined };
type JsonObject = { [key: string]: Json | undefined };

const TAGS: Record<Tag, string> = {
  Requests: "What contractors send, as text or as a file.",
  Orders: "Working on what was read: accounts, lines, and prices that need a manager.",
  Quotes: "Approved orders: as files, by email and into the ERP.",
  Catalog: "Items, accounts and margin rules, kept in step with your ERP.",
  Setup: "Keys, people, the audit log, and the calls other machines make.",
};

const ABOUT = `Reads the parts lists contractors send, matches them against your catalog, holds the margin and turns them into quotes.

Send an API key as \`Authorization: Bearer od_live_...\`. Amounts are in dollars per selling unit, margins are fractions of the price, and times are ISO 8601 with a time zone. Unknown fields are refused, so a typing mistake never passes unnoticed.

Every error is a problem document (RFC 9457) with a \`code\` that does not change. Calls that create something accept an \`Idempotency-Key\`, so they can be repeated after a lost connection. Lists come a page at a time: send \`next\` as \`cursor\` until it is null.`;

/* ------------------------------------------------------------------ */
/* Schemas                                                             */
/* ------------------------------------------------------------------ */

const WIDEST = Number.MAX_SAFE_INTEGER;

/** Correct, but many tools leave out the flag that such a pattern needs, and then fail on it. */
const isUnicodeOnly = (pattern: unknown): boolean => typeof pattern === "string" && pattern.includes("\\p{");

/** zod says a few things that are true but only get in a reader's way. */
function tidy(schema: Record<string, unknown>): void {
  const { format, pattern, example } = schema;
  // The format says it already, and shorter.
  if (format === "date-time" || format === "date" || format === "email") delete schema.pattern;
  if (isUnicodeOnly(pattern)) delete schema.pattern;
  // Two patterns on one text come as a list. The ones that are left go on the text itself.
  if (Array.isArray(schema.allOf) && schema.allOf.every((part) => Object.keys(part).join() === "pattern")) {
    const left = schema.allOf.filter((part) => !isUnicodeOnly(part.pattern));
    delete schema.allOf;
    if (left.length === 1) schema.pattern = left[0].pattern;
    else if (left.length > 1) schema.allOf = left;
  }
  if (schema.maximum === WIDEST) delete schema.maximum;
  if (schema.minimum === -WIDEST) delete schema.minimum;
  if (example !== undefined) {
    schema.examples = [example];
    delete schema.example;
  }
  // The name is the key it is filed under.
  delete schema.id;
}

/** Named schemas end up here once, and everything else points to them. */
class Schemas {
  readonly all: Record<string, JsonObject> = {};
  /** The ones a caller sends. An unknown field in these is refused. */
  readonly sent = new Set<string>();

  add(schema: z.ZodType, sent: boolean): JsonObject {
    // One level down, so that a schema with a name of its own becomes a reference as well.
    const wrapped = z.toJSONSchema(z.object({ it: schema }), {
      target: "draft-2020-12",
      io: "input",
      override: ({ jsonSchema }) => tidy(jsonSchema as Record<string, unknown>),
    });
    const { $defs = {}, properties } = JSON.parse(
      JSON.stringify(wrapped).replaceAll('"#/$defs/', '"#/components/schemas/'),
    ) as { $defs?: Record<string, JsonObject>; properties: { it: JsonObject } };
    for (const [name, body] of Object.entries($defs)) {
      this.all[name] = body;
      if (sent) this.sent.add(name);
    }
    return sent ? properties.it : open(properties.it);
  }

  /** What only ever comes back may gain fields later, so it does not promise that it will not. */
  finished(): Record<string, JsonObject> {
    const names = Object.keys(this.all).sort((a, b) => a.localeCompare(b, "en"));
    return Object.fromEntries(
      names.map((name) => [name, this.sent.has(name) ? this.all[name] : open(this.all[name])]),
    );
  }
}

function open<T extends Json>(schema: T): T {
  if (Array.isArray(schema)) return schema.map(open) as T;
  if (typeof schema !== "object" || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key, value]) => !(key === "additionalProperties" && value === false))
      .map(([key, value]) => [key, value === undefined ? value : open(value)]),
  ) as T;
}

const Problem = z
  .looseObject({
    type: z.string().meta({ description: "Where the code is explained, on this server" }),
    title: z.string(),
    status: z.number().int(),
    code: z
      .enum(Object.keys(PROBLEMS) as [ProblemCode, ...ProblemCode[]])
      .meta({ description: "What a program should look at" }),
    detail: z.string().meta({ description: "What happened, for a person" }),
    requestId: z.string().meta({ description: "Finds this call in the server's log" }),
    errors: z
      .array(z.strictObject({ path: z.string(), message: z.string() }))
      .optional()
      .meta({ description: "Everything that is wrong with the body or the query" }),
    missing: z
      .array(z.string())
      .optional()
      .meta({ description: "The variables that still have to be set" }),
  })
  .meta({ id: "Problem", description: "RFC 9457. Some codes add fields of their own." });

/* ------------------------------------------------------------------ */
/* Operations                                                          */
/* ------------------------------------------------------------------ */

const security = (access: Access): Json[] => {
  switch (access) {
    case "open":
      return [];
    case "optional":
      return [{}, { apiKey: [] }];
    case "signed":
      return [{ webhookSignature: [] }];
    case "scheduler":
      return [{ schedulerSecret: [] }];
    default:
      return [{ apiKey: [access] }];
  }
};

/** What any call of this kind can run into, on top of what the operation names itself. */
function problemsOf({ access, params, query, body, needs, repeatable, method, problems }: Operation) {
  const known = access !== "open" && access !== "signed" && access !== "scheduler";
  const scoped = known && access !== "optional";
  const codes: (ProblemCode | false)[] = [
    ...problems,
    // A header that is no key, somebody else's name, or a name nobody here has.
    ...(known ? (["key-invalid", "key-missing", "scope-missing", "rate-limited", "validation-failed"] as const) : []),
    params !== null && "not-found",
    (query !== null || body !== null) && "validation-failed",
    // An address, a body or an Idempotency-Key that cannot be read.
    (params !== null || body !== null || repeatable) && "malformed-request",
    ...(body ? (["too-large", "unsupported-type"] as const) : []),
    ...(repeatable ? (["idempotency-key-reused", "idempotency-key-busy"] as const) : []),
    method !== "GET" && scoped && "changed-meanwhile",
    needs !== null && "not-configured",
    "internal-error",
    "misconfigured",
    "database-unavailable",
  ];
  return [...new Set(codes.filter((code) => code !== false))];
}

const parameters = (schema: z.ZodObject, place: "path" | "query", schemas: Schemas): JsonObject[] => {
  const { properties = {}, required = [] } = schemas.add(schema, true) as {
    properties?: Record<string, JsonObject>;
    required?: string[];
  };
  return Object.entries(properties).map(([name, { description, ...shape }]) => ({
    name,
    in: place,
    required: required.includes(name),
    description,
    schema: shape,
  }));
};

function describe(operation: Operation, schemas: Schemas): JsonObject {
  const { access, params, query, body, reply, repeatable, cost } = operation;
  const known = access !== "open" && access !== "signed" && access !== "scheduler";

  const success = (description: string): JsonObject => {
    const types = reply.mediaTypes ?? (reply.schema ? ["application/json"] : []);
    return {
      description,
      headers: known ? { "RateLimit-Remaining": { $ref: "#/components/headers/RateLimitRemaining" } } : undefined,
      content:
        types.length === 0
          ? undefined
          : Object.fromEntries(
              types.map((type) => [
                type,
                {
                  schema: reply.schema
                    ? schemas.add(reply.schema, false)
                    : type === "application/json"
                      ? { type: "object" }
                      : { type: "string" },
                },
              ]),
            ),
    };
  };

  const byStatus = new Map<number, ProblemCode[]>();
  for (const code of problemsOf(operation)) {
    const { status } = PROBLEMS[code];
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }
  const failures = [...byStatus].sort(([a], [b]) => a - b).map(([status, codes]) => [
    String(status),
    {
      description: codes.map((code) => `\`${code}\`: ${PROBLEMS[code].title}.`).join("\n"),
      content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } },
    },
  ]);

  return {
    operationId: operation.id,
    tags: [operation.tag],
    summary: operation.summary,
    description: [
      operation.description,
      cost > 1 && `Counts as ${cost} units of the key's allowance per minute.`,
    ]
      .filter(Boolean)
      .join("\n\n") || undefined,
    security: security(access),
    parameters: [
      ...(params ? parameters(params, "path", schemas) : []),
      ...(query ? parameters(query, "query", schemas) : []),
      ...(known ? [{ $ref: "#/components/parameters/Person" }] : []),
      ...(repeatable ? [{ $ref: "#/components/parameters/IdempotencyKey" }] : []),
    ],
    requestBody: body
      ? {
          required: !body.optional,
          description: `Up to ${sizeLabel(body.maxBytes)}.`,
          content: Object.fromEntries(
            Object.entries(body.content).map(([type, { schema, example }]) => [
              type,
              { schema: schemas.add(schema, true), example: example as Json | undefined },
            ]),
          ),
        }
      : undefined,
    responses: {
      [String(reply.status)]: success(reply.description),
      ...(reply.also ? { [String(reply.also.status)]: success(reply.also.description) } : {}),
      ...Object.fromEntries(failures),
    },
  };
}

/* ------------------------------------------------------------------ */
/* What we call                                                        */
/* ------------------------------------------------------------------ */

const ReleasedQuote = z
  .looseObject({
    id: z.string().meta({ description: "The delivery. The same for every try, so a repeat can be told apart." }),
    event: z.literal("quote.released"),
    createdAt: z.iso.datetime(),
    organization: z.looseObject({ id: z.string(), name: z.string() }),
    quote: Quote,
  })
  .meta({ id: "ReleasedQuote", description: "What is posted to ERP_WEBHOOK_URL" });

const headerParameter = (name: string, description: string): JsonObject => ({
  name,
  in: "header",
  required: true,
  description,
  schema: { type: "string" },
});

const webhooks = (schemas: Schemas): JsonObject => ({
  "quote.released": {
    post: {
      operationId: "onQuoteReleased",
      tags: ["Quotes"],
      summary: "A quote is released to the ERP",
      description:
        "Sent to ERP_WEBHOOK_URL. Check the signature, then answer with any 2xx within 10 seconds. An answer of 408, 425, 429 or 5xx, or none at all, is tried again; any other answer counts as a refusal.",
      security: [],
      parameters: [
        headerParameter(
          "OrderDesk-Signature",
          "t=<unix seconds>,v1=<hex>. The hex is HMAC-SHA256 with ERP_WEBHOOK_SECRET over the timestamp, a dot and the exact body.",
        ),
        headerParameter("OrderDesk-Event", "quote.released"),
        headerParameter("OrderDesk-Delivery", "The id of the delivery, the same for every try"),
      ],
      requestBody: {
        required: true,
        content: { "application/json": { schema: schemas.add(ReleasedQuote, false) } },
      },
      responses: {
        "200": {
          description: "Taken. The ERP's own order number, if there is one, is kept with the quote.",
          content: {
            "application/json": {
              schema: { type: "object", properties: { reference: { type: "string" } } },
            },
          },
        },
      },
    },
  },
});

/* ------------------------------------------------------------------ */
/* All of it                                                           */
/* ------------------------------------------------------------------ */

export function openApiDocument(): JsonObject {
  const schemas = new Schemas();
  schemas.add(Problem, false);

  const paths: Record<string, JsonObject> = {};
  for (const operation of OPERATIONS) {
    (paths[operation.path] ??= {})[operation.method.toLowerCase()] = describe(operation, schemas);
  }
  const outgoing = webhooks(schemas);

  return {
    openapi: "3.1.0",
    info: { title: "OrderDesk Pro API", version: "1.0.0", description: ABOUT },
    servers: [{ url: "/api/v1" }],
    tags: Object.entries(TAGS).map(([name, description]) => ({ name, description })),
    paths,
    webhooks: outgoing,
    components: {
      schemas: schemas.finished(),
      parameters: {
        Person: {
          name: PERSON_HEADER,
          in: "header",
          required: false,
          description:
            "Whose work this is, by an id from GET /people. A key that belongs to a person speaks for that person already.",
          schema: { type: "string" },
        },
        IdempotencyKey: {
          name: IDEMPOTENCY_HEADER,
          in: "header",
          required: false,
          description:
            "A UUID of your own. The same key with the same request gets the first answer again for a day, and with another request a 409.",
          schema: { type: "string", maxLength: 255 },
        },
      },
      headers: {
        RateLimitRemaining: {
          description: "Units left this minute. RateLimit-Limit and RateLimit-Reset come with it.",
          schema: { type: "integer" },
        },
      },
      securitySchemes: {
        apiKey: {
          type: "http",
          scheme: "bearer",
          description: "An API key. The scope a call needs is listed with it.",
        },
        webhookSignature: {
          type: "apiKey",
          in: "header",
          name: "svix-signature",
          description: "Set by the mail service, along with svix-id and svix-timestamp.",
        },
        schedulerSecret: {
          type: "http",
          scheme: "bearer",
          description: "The value of CRON_SECRET.",
        },
      },
    },
  };
}

let text: string | null = null;

/** It cannot change while the server runs. */
export const openApiText = (): string => (text ??= JSON.stringify(openApiDocument()));
