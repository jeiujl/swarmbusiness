import { z } from "zod";
import { connect, inReading, inTransaction, isNoAnswer, MaybeSaved, type Db } from "@/server/db/client";
import { sameSecret } from "@/server/crypto";
import { SCOPES, type Scope } from "@/server/domain";
import { env, EnvironmentError, missingFor, type ConnectionId } from "@/server/env";
import { authenticate, bearerToken, requireScope, type Caller } from "@/server/http/auth";
import { check, readBody, type BodyReader, type Parsed } from "@/server/http/body";
import { claim, idempotencyKey, letGo, remember, type Remembered } from "@/server/http/idempotency";
import { ApiProblem, type ProblemCode } from "@/server/http/problem";
import { allowanceHeaders, spendAllowance } from "@/server/http/rate-limit";
import { newId } from "@/server/ids";
import { databaseError, errorFields, log, type LogFields } from "@/server/log";
import { whatHappened, withProgress } from "@/server/progress";
import { deskOn, type Desk } from "@/server/services/desk";

/**
 * One definition per call. The route handlers, the validation and the OpenAPI
 * document all come from it, so they cannot drift apart.
 */

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type Access =
  /** Needs a key with this scope. */
  | Scope
  /** Says more to a caller with a key. */
  | "optional"
  /** Anyone. */
  | "open"
  /** No key, but the body has to carry a valid signature. */
  | "signed"
  /** Whoever knows CRON_SECRET. */
  | "scheduler";

export type Tag = "Requests" | "Orders" | "Quotes" | "Catalog" | "Setup";

interface Call<P, Q, B> {
  request: Request;
  requestId: string;
  /** One clock for the whole call. */
  now: Date;
  params: P;
  query: Q;
  body: B;
  /** The transaction of this call, or the plain database when work is "steps" or nobody has signed in. */
  db: Db;
}

/** With a key there is a desk to work at. Without one there may be nobody. */
export type Context<A extends Access, P, Q, B> = Call<P, Q, B> &
  (A extends Scope ? Desk & { caller: Caller } : { caller: Caller | null });

export interface Reply<T> {
  status?: Success;
  body?: T;
  headers?: Record<string, string>;
  /** Answers with a file instead of JSON. */
  file?: { content: string | Uint8Array<ArrayBuffer>; type: string };
  /** Kept for a repeated call instead of body, when body shows something once. */
  repeat?: T;
}

type Success = 200 | 201 | 202 | 204;

interface Described<R extends z.ZodType> {
  status: Success;
  description: string;
  /** Another way it can go well, with an answer of the same shape. */
  also?: { status: Success; description: string };
  schema?: R;
  /** For files. */
  mediaTypes?: string[];
}

export interface Definition<
  A extends Access,
  P extends z.ZodObject,
  Q extends z.ZodObject,
  B,
  R extends z.ZodType,
> {
  /** The operationId: "approveOrder" */
  id: string;
  method: Method;
  /** Under /api/v1: "/orders/{orderId}/approve" */
  path: `/${string}`;
  tag: Tag;
  summary: string;
  description?: string;
  access: A;
  /** Units of the key's allowance per minute. */
  cost?: number;
  /** Answers 501, and says what to set, until this is connected. */
  needs?: ConnectionId;
  params?: P;
  query?: Q;
  body?: BodyReader<B>;
  reply: Described<R>;
  /** What it can answer besides the problems every call has in common. */
  problems?: ProblemCode[];
  /**
   * whole: everything happens in one transaction, or nothing does.
   * steps: it talks to another service in between, and opens transactions itself.
   * Left out, it only reads, and gives up on the database sooner.
   */
  work?: "whole" | "steps";
  /** Accepts an Idempotency-Key. Usual for calls that create something. */
  repeatable?: boolean;
  /** Not worth a line in the log when it goes well. */
  quiet?: boolean;
  run: (context: Context<A, z.output<P>, z.output<Q>, B>) => Promise<Reply<z.input<R>>>;
}

/** A definition without its types, for lists of them. */
export interface Operation {
  id: string;
  method: Method;
  path: string;
  tag: Tag;
  summary: string;
  description?: string;
  access: Access;
  cost: number;
  needs: ConnectionId | null;
  params: z.ZodObject | null;
  query: z.ZodObject | null;
  body: BodyReader<unknown> | null;
  reply: Described<z.ZodType>;
  problems: ProblemCode[];
  repeatable: boolean;
  answer: (request: Request, params: Record<string, string>) => Promise<Response>;
}

const Nothing = z.strictObject({});
type Nothing = typeof Nothing;

export function operation<
  A extends Access,
  P extends z.ZodObject = Nothing,
  Q extends z.ZodObject = Nothing,
  B = undefined,
  R extends z.ZodType = z.ZodUndefined,
>(definition: Definition<A, P, Q, B, R>): Operation {
  const { id, method, path, tag, summary, description, access, reply } = definition;
  return {
    id,
    method,
    path,
    tag,
    summary,
    description,
    access,
    cost: definition.cost ?? 1,
    needs: definition.needs ?? null,
    params: definition.params ?? null,
    query: definition.query ?? null,
    body: definition.body ?? null,
    reply,
    problems: definition.problems ?? [],
    repeatable: definition.repeatable ?? false,
    answer: (request, params) => withProgress(() => answer(definition, request, params)),
  };
}

const isScope = (access: Access): access is Scope => (SCOPES as readonly string[]).includes(access);

function requireConnected(id: ConnectionId): void {
  const missing = missingFor(id);
  if (missing.length === 0) return;
  const names = new Intl.ListFormat("en-US").format(missing);
  throw new ApiProblem("not-configured", `Set ${names} on the server to switch this on.`, { missing });
}

function requireScheduler(request: Request): void {
  if (sameSecret(bearerToken(request) ?? "", env().CRON_SECRET!)) return;
  throw new ApiProblem("key-invalid", "This call is for the scheduler. It needs CRON_SECRET as its bearer token.");
}

async function answer<
  A extends Access,
  P extends z.ZodObject,
  Q extends z.ZodObject,
  B,
  R extends z.ZodType,
>(
  definition: Definition<A, P, Q, B, R>,
  request: Request,
  rawParams: Record<string, string>,
): Promise<Response> {
  const started = performance.now();
  const requestId = requestIdOf(request);
  const line: LogFields = {
    requestId,
    method: request.method,
    route: definition.path,
    operation: definition.id,
  };
  let headers: Record<string, string> = {};
  let response: Response;

  try {
    const settings = env();
    const { db } = await connect();
    const known = definition.access === "optional" || isScope(definition.access);
    const caller = known ? await authenticate(db, request) : null;
    if (caller) {
      line.organization = caller.organization.id;
      line.key = caller.key.id;
      headers = allowanceHeaders(
        await spendAllowance(
          db,
          caller.key.id,
          definition.cost ?? 1,
          settings.API_RATE_LIMIT_PER_MINUTE,
        ),
      );
    }
    if (isScope(definition.access)) requireScope(caller, definition.access);
    if (definition.needs) requireConnected(definition.needs);
    if (definition.access === "scheduler") requireScheduler(request);

    const params = await readParams(definition.params ?? (Nothing as unknown as P), rawParams);
    const { pathname, search, searchParams } = new URL(request.url);
    const query = await check(
      definition.query ?? (Nothing as unknown as Q),
      Object.fromEntries(searchParams),
      "query",
    );
    const repeatKey = definition.repeatable && caller ? idempotencyKey(request) : null;
    const { value: body, fingerprint } = definition.body
      ? await readBody(request, definition.body)
      : ({ value: undefined, fingerprint: "" } as Parsed<B>);

    const now = new Date();
    const run = (on: Db) =>
      definition.run({
        ...(caller && deskOn(on, { caller, requestId, now })),
        ...{ request, requestId, now, params, query, body, caller, db: on },
      } as Context<A, z.output<P>, z.output<Q>, B>);
    const finish = (reply: Reply<z.input<R>>) => toResponse(definition.reply, reply);

    if (!repeatKey) {
      const { work } = definition;
      const reads = !work && caller !== null;
      response = finish(await (work === "whole" ? inTransaction(db, run) : reads ? inReading(db, run) : run(db)));
    } else {
      const held = {
        organizationId: caller!.organization.id,
        // Two programs of one company may count their calls the same way.
        key: `${caller!.key.id} ${repeatKey}`,
        fingerprint: `${caller!.person?.id ?? ""} ${request.method} ${pathname}${search} ${fingerprint}`,
        holdSeconds: 120,
      };
      response =
        definition.work === "whole"
          ? await inTransaction(db, async (tx) => {
              const first = await claim(tx, held);
              if (first) return repeated(first);
              const reply = await run(tx);
              await remember(tx, held, toRemember(definition.reply, reply));
              return finish(reply);
            })
          : await inSteps(db, held, () => run(db), definition.reply, finish);
    }
  } catch (error) {
    const problem = toProblem(error, request.method);
    line.code = problem.code;
    // One of ours explains itself. Its detail can hold an address, so it stays out of the log.
    if (!(error instanceof ApiProblem)) Object.assign(line, errorFields(error));
    const { serviceStatus } = problem.more.extra ?? {};
    if (typeof serviceStatus === "number") line.serviceStatus = serviceStatus;
    response = problem.toResponse(requestId);
  }

  for (const [name, value] of Object.entries(headers)) {
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  response.headers.set("X-Request-Id", requestId);
  if (!response.headers.has("Cache-Control")) response.headers.set("Cache-Control", "no-store");

  line.status = response.status;
  line.ms = Math.round(performance.now() - started);
  const failed = response.status >= 500 && response.status !== 501;
  if (failed || !definition.quiet) log(failed ? "error" : "info", "request", line);
  return response;
}

/** A call that reaches outside cannot be undone, so its key is held before it starts. */
async function inSteps<T>(
  db: Db,
  held: Parameters<typeof claim>[1],
  run: () => Promise<Reply<T>>,
  described: Described<z.ZodType>,
  finish: (reply: Reply<T>) => Response,
): Promise<Response> {
  const first = await claim(db, held);
  if (first) return repeated(first);
  let reply: Reply<T>;
  try {
    reply = await run();
  } catch (error) {
    await letGo(db, held).catch(() => {});
    throw error;
  }
  // It is done by now. Whoever asked has to hear that, even where the answer cannot be kept for a repeat.
  await remember(db, held, toRemember(described, reply)).catch((error) =>
    log("error", "idempotency-key", { organization: held.organizationId, ...errorFields(error) }),
  );
  return finish(reply);
}

/* ------------------------------------------------------------------ */
/* In and out                                                          */
/* ------------------------------------------------------------------ */

/** A caller can bring its own id, to find one call in the logs of both sides. */
function requestIdOf(request: Request): string {
  const given = request.headers.get("x-request-id");
  return given && /^[A-Za-z0-9_.:-]{8,100}$/.test(given) ? given : newId("req");
}

/** An id that could not exist is one that does not exist. */
async function readParams<P extends z.ZodObject>(
  schema: P,
  params: Record<string, string>,
): Promise<z.output<P>> {
  const read = await schema.safeParseAsync(params);
  if (read.success) return read.data;
  throw new ApiProblem("not-found", "There is nothing at this address.");
}

function toRemember<T>(described: Described<z.ZodType>, reply: Reply<T>): Remembered {
  return {
    status: reply.status ?? described.status,
    body: JSON.stringify(reply.repeat ?? reply.body ?? null),
    headers: reply.headers ?? {},
  };
}

function toResponse<T>(described: Described<z.ZodType>, reply: Reply<T>): Response {
  const status = reply.status ?? described.status;
  if (reply.file) {
    return new Response(reply.file.content, {
      status,
      headers: { ...reply.headers, "Content-Type": reply.file.type },
    });
  }
  if (reply.body === undefined) return new Response(null, { status, headers: reply.headers });
  if (process.env.NODE_ENV !== "production") assertDescribed(described, reply.body);
  return Response.json(reply.body, { status, headers: reply.headers });
}

const repeated = ({ status, body, headers }: Remembered): Response =>
  new Response(body, {
    status,
    headers: { ...headers, "Content-Type": "application/json", "Idempotent-Replayed": "true" },
  });

/** While developing and testing: the OpenAPI document has to tell the truth about every answer. */
function assertDescribed({ schema }: Described<z.ZodType>, body: unknown): void {
  // Through JSON first, because that is what the caller will see.
  const read = schema?.safeParse(JSON.parse(JSON.stringify(body)));
  if (read && !read.success) {
    throw new Error(`The answer does not match its own description:\n${z.prettifyError(read.error)}`);
  }
}

/* ------------------------------------------------------------------ */
/* What went wrong                                                     */
/* ------------------------------------------------------------------ */

function toProblem(error: unknown, method: string): ApiProblem {
  // One of ours says itself what has happened.
  if (error instanceof ApiProblem) return error;
  if (error instanceof EnvironmentError) {
    log("error", "settings", { problems: error.problems });
    return new ApiProblem("misconfigured", "One of the server's settings is not right. Its log says which.");
  }

  const maybe = error instanceof MaybeSaved ? "It may have been saved all the same: read it again before you repeat the call." : null;
  const happened = whatHappened() ?? maybe;
  const problem = (code: ProblemCode, detail: string, headers?: Record<string, string>) =>
    new ApiProblem(code, happened ? `${detail} ${happened}` : detail, { headers });
  /** Whoever wanted to change something has to know where that stands. */
  const failed = (code: ProblemCode, detail: string, headers?: Record<string, string>) =>
    problem(code, happened || method === "GET" ? detail : `${detail} Nothing was changed.`, headers);
  const busy = () => failed("database-unavailable", "The database is not answering right now.", { "Retry-After": "5" });

  if (isNoAnswer(error)) return busy();
  const code = databaseError(error).database?.code;
  if (!code) return failed("internal-error", "This call failed.");
  // Out of connections, taking none, shutting down, or slower than we are prepared to wait.
  if (/^(08|53|57)/.test(code) || code === "55000" || code === "55P03") return busy();
  if (code === "42P01" || code === "42703" || code === "3F000") {
    return problem("misconfigured", "The database is not on the current schema. Run npm run db:migrate.");
  }
  if (code === "28P01" || code === "28000" || code === "3D000") {
    return problem("misconfigured", "The database refused the sign-in in DATABASE_URL.");
  }
  if (/^(40|23503|23505)/.test(code)) {
    return problem("changed-meanwhile", "This was changed by another call at the same moment.");
  }
  return failed("internal-error", "This call failed.");
}
