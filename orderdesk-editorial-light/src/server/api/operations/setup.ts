import { lt, sql } from "drizzle-orm";
import { z } from "zod";
import { keyAnswer } from "@/server/api/answers";
import { LETTERHEAD, NEW_KEY, PEOPLE } from "@/server/api/examples";
import {
  ApiKey,
  Brand,
  id,
  LoggedChange,
  Moment,
  NewApiKey,
  Organization,
  Person,
  ServerStatus,
} from "@/server/api/schemas";
import { sha256 } from "@/server/crypto";
import { connect } from "@/server/db/client";
import { idempotencyKeys, rateLimits } from "@/server/db/schema";
import { SCOPES } from "@/server/domain";
import { env, missingFor } from "@/server/env";
import { json, MB, signedJson } from "@/server/http/body";
import { pageFrom, pageOf, pageQuery, readCursor } from "@/server/http/cursor";
import { operation } from "@/server/http/operation";
import { ApiProblem } from "@/server/http/problem";
import { spendAllowance } from "@/server/http/rate-limit";
import { checkSvixSignature } from "@/server/http/svix";
import { InboundEvent } from "@/server/outbound/resend";
import { changePeople, listPeople, removePerson } from "@/server/services/catalog";
import { deliverDue } from "@/server/services/erp";
import { receiveEmail } from "@/server/services/inbound";
import { checkNewKey } from "@/server/services/floors";
import { createKey, listKeys, revokeKey } from "@/server/services/keys";
import { listChanges } from "@/server/services/lists";
import { changeBrand, readOrganization } from "@/server/services/organizations";
import { openSandboxCopy } from "@/server/services/sandbox";
import { serverStatus } from "@/server/services/status";

/** Setting the server up, keeping it running, and what other machines call. */

export const health = operation({
  id: "getHealth",
  method: "GET",
  path: "/health",
  tag: "Setup",
  summary: "Is the server up",
  description: "For uptime checks. Answers 200 when the server and its database do, and 503 when the database does not.",
  access: "open",
  quiet: true,
  reply: {
    status: 200,
    description: "Everything answers",
    schema: z.strictObject({ status: z.literal("ok"), time: Moment }).meta({ id: "Health" }),
  },
  run: async ({ db, now }) => {
    await db.execute(sql`select 1`);
    return { body: { status: "ok" as const, time: now.toISOString() } };
  },
});

export const status = operation({
  id: "getStatus",
  method: "GET",
  path: "/status",
  tag: "Setup",
  summary: "What is connected",
  description:
    "Which connections are ready and which variables are still missing, by name and never by value. With a key it also says what the key opens, which is the quickest way to test one.",
  access: "optional",
  quiet: true,
  reply: { status: 200, description: "What this server can do", schema: ServerStatus },
  run: async ({ db, caller, now }) => {
    const { sandbox } = await connect();
    return { body: await serverStatus(db, { sandbox, caller, now }) };
  },
});

/* ------------------------------------------------------------------ */
/* Keys and people                                                     */
/* ------------------------------------------------------------------ */

const HOUR = 60 * 60 * 1000;

/** Where a call comes from, as well as it can be told. Only its hash is kept. */
function clientOf(request: Request): string {
  const passedOn = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return sha256(passedOn || "unknown").slice(0, 32);
}

const TOO_MANY = "Six sandbox keys a minute is enough for anyone.";

export const openSandbox = operation({
  id: "createSandboxKey",
  method: "POST",
  path: "/sandbox/key",
  tag: "Setup",
  summary: "Get a key to try the API with",
  description:
    "Only while the server has no DATABASE_URL. Every key opens its own copy of the demo catalog, accounts and sample requests. Nobody else sees what you do with it, and it is gone when the key expires or the server restarts.",
  access: "open",
  work: "whole",
  reply: {
    status: 201,
    description: "A key with every scope, good for a day. This is the only time it is shown.",
    schema: z
      .strictObject({
        key: z.string().meta({ example: "od_test_4Zk0…" }),
        expiresAt: Moment,
        organization: z.strictObject({ id: z.string(), name: z.string() }),
        inboundAddress: z
          .string()
          .meta({ description: "Where a signed inbound email has to be addressed to reach this copy" }),
      })
      .meta({ id: "SandboxKey" }),
  },
  problems: ["not-found", "rate-limited"],
  run: async ({ db, request, now }) => {
    if (!(await connect()).sandbox) {
      throw new ApiProblem("not-found", "This server has a database, so there is no sandbox. Ask an admin for a key.");
    }
    await spendAllowance(db, `sandbox:${clientOf(request)}`, 1, 6, TOO_MANY);
    await spendAllowance(db, "sandbox", 1, 60, "This sandbox is busy.");
    const { id: organizationId, name, inboundAddress } = await openSandboxCopy(db);
    const expiresAt = new Date(now.getTime() + 24 * HOUR);
    const { token } = await createKey(
      db,
      organizationId,
      { name: "Sandbox key", scopes: [...SCOPES], expiresAt },
      { createdBy: "Sandbox", sandbox: true },
    );
    return {
      body: {
        key: token,
        expiresAt: expiresAt.toISOString(),
        organization: { id: organizationId, name },
        inboundAddress,
      },
    };
  },
});

export const getKeys = operation({
  id: "listKeys",
  method: "GET",
  path: "/keys",
  tag: "Setup",
  summary: "List the API keys",
  description: "With their scopes, whose they are, when each was used last, and whether it was revoked or has expired.",
  access: "admin",
  reply: {
    status: 200,
    description: "Every key of your organization, the newest first. Never the keys themselves.",
    schema: z.strictObject({ data: z.array(ApiKey) }),
  },
  run: async (context) => ({ body: { data: (await listKeys(context)).map(keyAnswer) } }),
});

export const postKey = operation({
  id: "createKey",
  method: "POST",
  path: "/keys",
  tag: "Setup",
  summary: "Make an API key",
  description:
    "The token is in the answer once and cannot be looked up later, because only its hash is stored. Give every program a key of its own with the scopes it needs, so that one can be replaced without touching the others. A call made for a rep can only make a key for that rep.",
  access: "admin",
  body: json(NewApiKey, { example: NEW_KEY }),
  work: "whole",
  repeatable: true,
  reply: {
    status: 201,
    description: "The key",
    schema: z
      .strictObject({
        key: ApiKey,
        token: z.string().nullable().meta({
          description: "What goes after Bearer. null when an Idempotency-Key repeats the call.",
        }),
      })
      .meta({ id: "CreatedKey" }),
  },
  problems: ["manager-required"],
  run: async (context) => {
    const { db, caller, body, now } = context;
    checkNewKey(context, body);
    const { sandbox } = await connect();
    const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    if (expiresAt && expiresAt <= now) {
      throw new ApiProblem("validation-failed", "The key would have expired already.", {
        errors: [{ path: "expiresAt", message: "Has to be in the future" }],
      });
    }
    const { row, token } = await createKey(
      db,
      caller.organization.id,
      { ...body, expiresAt },
      { createdBy: caller.by, sandbox },
    );
    await context.audit("key.created", row.id, { scopes: row.scopes, personId: row.personId });
    const key = keyAnswer(row);
    return { body: { key, token }, repeat: { key, token: null } };
  },
});

export const deleteKey = operation({
  id: "revokeKey",
  method: "DELETE",
  path: "/keys/{keyId}",
  tag: "Setup",
  summary: "Revoke an API key",
  description: "It stops working at once and for good. A key cannot revoke itself.",
  access: "admin",
  params: z.strictObject({ keyId: id }),
  work: "whole",
  reply: { status: 204, description: "The key no longer works" },
  problems: ["key-in-use"],
  run: async (context) => {
    await revokeKey(context, context.params.keyId);
    return {};
  },
});

export const getOrganization = operation({
  id: "getOrganization",
  method: "GET",
  path: "/organization",
  tag: "Setup",
  summary: "Read the letterhead and the addresses for requests",
  description: "What is printed at the top of every quote, and the email addresses whose mail becomes a request.",
  access: "read",
  reply: { status: 200, description: "Your organization", schema: Organization },
  run: async (context) => ({ body: await readOrganization(context) }),
});

export const patchOrganization = operation({
  id: "changeOrganization",
  method: "PATCH",
  path: "/organization",
  tag: "Setup",
  summary: "Change the letterhead",
  description:
    "The name, address, color and logo on the PDF, the web page and the email of every quote. Send only what is different. A logo is a PNG or JPEG as a data URL, printed at most 210 by 38 points.",
  access: "admin",
  body: json(
    z.strictObject({ brand: Brand.partial().meta({ id: "BrandChange" }) }).meta({ id: "OrganizationChange" }),
    { example: LETTERHEAD },
  ),
  work: "whole",
  reply: { status: 200, description: "Your organization as it is now", schema: Organization },
  run: async (context) => ({ body: await changeBrand(context, context.body.brand) }),
});

const PeopleList = z.strictObject({ data: z.array(Person) });

export const getPeople = operation({
  id: "listPeople",
  method: "GET",
  path: "/people",
  tag: "Setup",
  summary: "List the people on the desk",
  description:
    "Send the header OrderDesk-Person with one of these ids to have a call count as that person's work. Answering a price exception needs a manager.",
  access: "read",
  reply: { status: 200, description: "Everyone, by id", schema: PeopleList },
  run: async (context) => ({ body: { data: await listPeople(context) } }),
});

export const putPeople = operation({
  id: "savePeople",
  method: "PUT",
  path: "/people",
  tag: "Setup",
  summary: "Add or change people",
  description: "People you leave out stay as they are. No two can have one name. A call made for a rep can add a rep and change their own entry. It takes a manager to change somebody else, to say who is a manager, or to give somebody a name that is taken.",
  access: "admin",
  body: json(z.strictObject({ people: z.array(Person).min(1).max(500) }), { example: PEOPLE }),
  work: "whole",
  reply: { status: 200, description: "Everyone, by id", schema: PeopleList },
  problems: ["manager-required"],
  run: async (context) => ({ body: { data: await changePeople(context, context.body.people) } }),
});

export const deletePerson = operation({
  id: "removePerson",
  method: "DELETE",
  path: "/people/{personId}",
  tag: "Setup",
  summary: "Remove someone",
  description: "Their own keys stop working too. What they did stays on record under their name. It takes a manager to remove a manager.",
  access: "admin",
  params: z.strictObject({ personId: id.meta({ example: "kit" }) }),
  work: "whole",
  reply: { status: 204, description: "They are gone from the list" },
  problems: ["key-in-use", "manager-required"],
  run: async (context) => {
    await removePerson(context, context.params.personId);
    return {};
  },
});

export const getChanges = operation({
  id: "listChanges",
  method: "GET",
  path: "/audit-log",
  tag: "Setup",
  summary: "Read the audit log",
  description: "Every change anyone made, the latest first: who, when, with which key, and what, in ids and numbers. For people it has their names, before and after.",
  access: "admin",
  query: z.strictObject({
    targetId: id.optional().meta({
      description: "Only what was done to this one order, quote, item, account, category, key or person",
    }),
    orderId: id.optional().meta({
      description: "Everything around one order: the message it came in with, prices asked for, and its quote",
    }),
    ...pageQuery(200, 50),
  }),
  reply: { status: 200, description: "A page of changes", schema: pageOf(LoggedChange) },
  run: async (context) => {
    const { targetId, orderId, limit, cursor } = context.query;
    const at = readCursor(cursor, z.tuple([z.number().int()]));
    const rows = await listChanges(context, { targetId, orderId, beforeId: at?.[0], limit });
    return {
      body: pageFrom(
        rows,
        limit,
        (row) => [row.id],
        (row) => ({
          id: row.id,
          at: row.at.toISOString(),
          action: row.action,
          targetId: row.targetId,
          by: row.by,
          keyId: row.keyId,
          requestId: row.requestId,
          detail: row.detail,
        }),
      ),
    };
  },
});

/* ------------------------------------------------------------------ */
/* Called by other machines                                            */
/* ------------------------------------------------------------------ */

export const inboundEmail = operation({
  id: "receiveEmail",
  method: "POST",
  path: "/inbound/email",
  tag: "Setup",
  summary: "Take in an email",
  description:
    "The webhook for Resend's email.received event. The signature and its time are checked on the exact body before anything else happens. The message and its attachments become one request for the organization whose address it was sent to. A message that is delivered twice is filed once, and other events are acknowledged and ignored.",
  access: "signed",
  needs: "inbound-email",
  body: signedJson(InboundEvent, {
    maxBytes: MB,
    verify: (headers, body) =>
      checkSvixSignature(env().RESEND_WEBHOOK_SECRET!, headers, body, new Date()),
  }),
  work: "steps",
  reply: {
    status: 200,
    description: "Received",
    schema: z
      .strictObject({
        outcome: z.enum(["filed", "repeated", "ignored"]).meta({
          description: "repeated was on file already, ignored is another event or an address nobody here has",
        }),
        documents: z.array(z.strictObject({ id: z.string(), orderId: z.string() })),
      })
      .meta({ id: "InboundReceipt" }),
  },
  problems: ["signature-invalid", "service-refused", "service-unreachable"],
  run: async ({ db, body: { type, data }, requestId, now }) => {
    if (type !== "email.received" || !data.email_id) {
      return { body: { outcome: "ignored" as const, documents: [] } };
    }
    const recipients = [data.to, data.cc, data.bcc, data.received_for].flatMap((list) => list ?? []);
    return { body: await receiveEmail(db, { emailId: data.email_id, recipients }, { requestId, now }) };
  },
});

const Deliveries = z
  .strictObject({
    delivered: z.number().int(),
    waiting: z.number().int().meta({ description: "Got no answer and will be tried again" }),
    failed: z.number().int().meta({ description: "Refused, or tried too often. Release the quote again to retry." }),
  })
  .meta({ id: "DeliveryRun" });

/** Some schedulers can only GET, others only POST. */
const deliverWith = (method: "GET" | "POST") =>
  operation({
    id: method === "POST" ? "deliver" : "deliverByGet",
    method,
    path: "/cron/deliver",
    tag: "Setup",
    summary: method === "POST" ? "Retry ERP deliveries" : "Retry ERP deliveries, for schedulers that only GET",
    description:
      "Hands over the quotes the ERP did not take earlier and clears out expired records. Have a scheduler call it every five minutes or so, with CRON_SECRET as the bearer token.",
    access: "scheduler",
    needs: "scheduler",
    work: "steps",
    reply: { status: 200, description: "What came of it", schema: Deliveries },
    problems: ["key-invalid"],
    run: async ({ db, requestId }) => {
      const connected = missingFor("erp").length === 0;
      const counts = connected
        ? await deliverDue(db, requestId, Date.now() + 40_000)
        : { delivered: 0, waiting: 0, failed: 0 };
      await db.delete(idempotencyKeys).where(lt(idempotencyKeys.expiresAt, sql`now()`));
      await db.delete(rateLimits).where(lt(rateLimits.windowStart, sql`now() - interval '1 hour'`));
      return { body: counts };
    },
  });

export const deliver = deliverWith("POST");
export const deliverByGet = deliverWith("GET");
