import { and, asc, eq, getTableColumns, like, ne, sql } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { inTransaction, type Db } from "@/server/db/client";
import {
  customerContacts,
  customerDomains,
  customerFlags,
  customerPrices,
  customers,
  documents,
  itemCrossReferences,
  items,
  itemStock,
  itemSubstitutes,
  marginRules,
  orders,
  organizations,
  people,
} from "@/server/db/schema";
import { newId } from "@/server/ids";
import { addInboundAddress, createDemoOrganization } from "@/server/services/organizations";

/**
 * The sandbox: what the API runs on until there is a DATABASE_URL.
 *
 * Every sandbox key opens its own copy of the demo, so nothing one visitor
 * pastes can be seen by another.
 */

/** Never handed out. The copies are made from it. */
const TEMPLATE = "org_template";
const COPY_PREFIX = "org_sandbox_";

/** Copies kept before the oldest is thrown away. They live in this process's memory. */
const MOST_COPIES = 25;

/** Parents before children, so foreign keys hold while copying. */
const COPIED: PgTable[] = [
  people,
  items,
  itemStock,
  itemSubstitutes,
  itemCrossReferences,
  marginRules,
  customers,
  customerContacts,
  customerDomains,
  customerPrices,
  customerFlags,
  documents,
  orders,
];

/** Runs once, when the sandbox database starts. */
export async function prepareSandbox(db: Db): Promise<void> {
  const [ready] = await db.select().from(organizations).where(eq(organizations.id, TEMPLATE));
  if (ready) return;
  await inTransaction(db, (tx) => createDemoOrganization(tx, TEMPLATE, new Date()));
}

/** A fresh copy of the demo. The address is where a signed inbound email would find it. */
export async function openSandboxCopy(
  tx: Db,
): Promise<{ id: string; name: string; inboundAddress: string }> {
  const id = newId("org").replace("org_", COPY_PREFIX);

  const others = await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(and(like(organizations.id, `${COPY_PREFIX}%`), ne(organizations.id, id)))
    .orderBy(asc(organizations.createdAt), asc(organizations.id));
  for (const old of others.slice(0, Math.max(0, others.length - MOST_COPIES + 1))) {
    await tx.delete(organizations).where(eq(organizations.id, old.id));
  }

  await tx.execute(sql`
    insert into ${organizations} (id, name, brand, next_quote_number)
    select ${id}, name, brand, next_quote_number from ${organizations} where id = ${TEMPLATE}`);
  for (const table of COPIED) {
    const { organizationId, ...rest } = getTableColumns(table) as Record<string, { name: string }>;
    const columns = sql.join(
      Object.values(rest).map((column) => sql.identifier(column.name)),
      sql`, `,
    );
    await tx.execute(sql`
      insert into ${sql.identifier(getTableConfig(table).name)} (${sql.identifier(organizationId.name)}, ${columns})
      select ${id}, ${columns} from ${sql.identifier(getTableConfig(table).name)}
      where ${sql.identifier(organizationId.name)} = ${TEMPLATE}`);
  }

  const inboundAddress = `rfq@${id.slice(COPY_PREFIX.length)}.example`;
  await addInboundAddress(tx, id, inboundAddress);
  const [{ name }] = await tx
    .select({ name: organizations.name })
    .from(organizations)
    .where(eq(organizations.id, id));
  return { id, name, inboundAddress };
}
