import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import type { Brand, Person } from "@/lib/types";
import { sha256 } from "@/server/crypto";
import type { Db } from "@/server/db/client";
import { personFromRow } from "@/server/db/map";
import { apiKeys, organizations, people } from "@/server/db/schema";
import type { Scope } from "@/server/domain";
import { ApiProblem, type FieldError } from "@/server/http/problem";

/** Who is calling, for whom, and what they may do. */
export interface Caller {
  organization: { id: string; name: string; brand: Brand; deskVersion: number };
  key: {
    id: string;
    name: string;
    scopes: Scope[];
    expiresAt: Date | null;
    /** Whose own key it is. Null for a shared one, which can name anybody. */
    personId: string | null;
  };
  /** The person behind the call, when the key or the OrderDesk-Person header names one. */
  person: Person | null;
  /** The name changes are recorded under: the person's, or else the key's. */
  by: string;
}

export const PERSON_HEADER = "OrderDesk-Person";

const CHALLENGE = { "WWW-Authenticate": 'Bearer realm="OrderDesk"' };

/** The token in "Authorization: Bearer ...", or null when the header is not there. */
export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization")?.trim();
  if (!header) return null;
  const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
  if (token) return token;
  throw new ApiProblem("key-missing", "The Authorization header has to say Bearer, then the key.", {
    headers: CHALLENGE,
  });
}

export async function authenticate(db: Db, request: Request): Promise<Caller | null> {
  const token = bearerToken(request);
  if (!token) return null;

  // Looked up by its hash, so the time this takes says nothing about real keys.
  const [found] = await db
    .select({
      key: apiKeys,
      organization: {
        id: organizations.id,
        name: organizations.name,
        brand: organizations.brand,
        deskVersion: organizations.deskVersion,
      },
      alive: sql<boolean>`${apiKeys.revokedAt} is null and (${apiKeys.expiresAt} is null or ${apiKeys.expiresAt} > now())`,
    })
    .from(apiKeys)
    .innerJoin(organizations, eq(organizations.id, apiKeys.organizationId))
    .where(eq(apiKeys.hash, sha256(token)));

  if (!found?.alive) {
    throw new ApiProblem("key-invalid", "This key is not known, or it has been revoked or has expired.", {
      headers: { "WWW-Authenticate": `${CHALLENGE["WWW-Authenticate"]}, error="invalid_token"` },
    });
  }

  const { key, organization } = found;
  // Once a minute is enough to tell a key in use from a forgotten one.
  await db
    .update(apiKeys)
    .set({ lastUsedAt: sql`now()` })
    .where(
      and(
        eq(apiKeys.id, key.id),
        or(isNull(apiKeys.lastUsedAt), lt(apiKeys.lastUsedAt, sql`now() - interval '1 minute'`)),
      ),
    );

  const person = await personFor(db, organization.id, key, request.headers.get(PERSON_HEADER));
  return {
    organization,
    key: {
      id: key.id,
      name: key.name,
      scopes: key.scopes,
      expiresAt: key.expiresAt,
      personId: key.personId,
    },
    person,
    by: person?.name ?? key.name,
  };
}

/** A key that belongs to a person speaks for that person only. A shared key can name one per call. */
async function personFor(
  db: Db,
  organizationId: string,
  key: { personId: string | null },
  named: string | null,
): Promise<Person | null> {
  const id = named?.trim() || key.personId;
  if (!id) return null;
  if (key.personId && id !== key.personId) {
    throw new ApiProblem("scope-missing", `This key belongs to ${key.personId} and cannot act as someone else.`);
  }
  const [row] = await db
    .select()
    .from(people)
    .where(and(eq(people.organizationId, organizationId), eq(people.id, id)));
  if (!row) {
    throw new ApiProblem("validation-failed", `Nobody here has the id in ${PERSON_HEADER}. GET /people lists them.`, {
      errors: [{ path: PERSON_HEADER, message: "There is no such person" }],
    });
  }
  return personFromRow(row);
}

export function requireScope(caller: Caller | null, scope: Scope): Caller {
  if (!caller) {
    throw new ApiProblem("key-missing", "This call needs an API key.", { headers: CHALLENGE });
  }
  if (!caller.key.scopes.includes(scope)) {
    throw new ApiProblem("scope-missing", `This call needs the ${scope} scope, which ${caller.key.name} does not have.`, {
      headers: {
        "WWW-Authenticate": `${CHALLENGE["WWW-Authenticate"]}, error="insufficient_scope", scope="${scope}"`,
      },
    });
  }
  return caller;
}

/** A price under the floor is up to a manager, never to an unnamed key. about says what it is needed for. */
export function requireManager(
  caller: Pick<Caller, "person">,
  about?: { why: string; errors: FieldError[] },
): Person {
  if (caller.person?.role === "manager") return caller.person;
  const missing = caller.person
    ? `${caller.person.name} is not a manager.`
    : `Name the manager in the ${PERSON_HEADER} header. GET /people lists who can.`;
  throw new ApiProblem("manager-required", about ? `${about.why} ${missing}` : missing, {
    errors: about?.errors,
  });
}
