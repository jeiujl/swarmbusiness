import { parseArgs } from "node:util";
import { count, eq } from "drizzle-orm";
import { DEFAULT_BRAND } from "@/data/company";
import type { Person } from "@/lib/types";
import { Brand } from "@/server/api/schemas";
import { inTransaction, type Db } from "@/server/db/client";
import { customers, documents, items, organizations } from "@/server/db/schema";
import { newId } from "@/server/ids";
import { BY, chooseOrganization, openDatabase, print, runScript, say, ScriptError } from "@/server/script";
import { recordChanges, type Change } from "@/server/services/audit";
import {
  addInboundAddress,
  createDemoOrganization,
  createOrganization,
} from "@/server/services/organizations";

const HELP = `Sets up an organization in the database in DATABASE_URL.

  npm run db:seed
      Loads the demo: its catalog, accounts, margin rules, people and sample requests.

  npm run db:seed -- --empty "Blackhawk Supply" --email quotes@blackhawk.example
      Starts an organization of your own, with the margin rules of the demo and nothing else.
      --phone "815-555-0199"          printed on quotes
      --address "14 Mill Road"        printed on quotes, once for each line
      --manager "Dana Cole"           somebody who may allow prices under the floor
      --first-quote 5001              the number of the first quote, 10001 when left out
      --inbound rfq@blackhawk.example mail sent here becomes requests, once for each address

  npm run db:seed -- --organization org_... --inbound parts@blackhawk.example
      Adds an address to an organization that is there already.

The id of the organization is printed. A key for it comes from: npm run api:key -- --help`;

runScript(async () => {
  const { values: given } = parseArgs({
    options: {
      help: { type: "boolean", short: "h" },
      empty: { type: "string" },
      email: { type: "string" },
      phone: { type: "string" },
      address: { type: "string", multiple: true },
      manager: { type: "string" },
      "first-quote": { type: "string" },
      inbound: { type: "string", multiple: true },
      organization: { type: "string" },
      again: { type: "boolean" },
    },
  });
  if (given.help) return say(HELP);

  const db = await openDatabase();
  const inbound = (given.inbound ?? []).map((address) => address.trim().toLowerCase());
  for (const address of inbound) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new ScriptError(`${address} is not an email address.`);
  }

  if (given.organization !== undefined) {
    const { id, name } = await chooseOrganization(db, given.organization);
    if (inbound.length === 0) throw new ScriptError("Say which address to add, with --inbound.");
    await inTransaction(db, (tx) => addAddresses(tx, id, inbound));
    say(`Mail sent to ${inbound.join(" and ")} now becomes requests for ${name}.`);
    return print(id);
  }

  if (given.empty !== undefined) {
    const brand = Brand.safeParse({
      ...DEFAULT_BRAND,
      name: given.empty,
      tagline: "",
      address: given.address ?? [],
      phone: given.phone ?? "",
      email: given.email,
    });
    if (!brand.success) {
      const [{ path, message }] = brand.error.issues;
      throw new ScriptError(
        path[0] === "email" ? "Give the address quotes come from, with --email." : `${path[0] === "name" ? "The name" : String(path[0])}: ${message}`,
      );
    }
    const firstQuoteNumber = Number(given["first-quote"] ?? 10001);
    if (!Number.isInteger(firstQuoteNumber) || firstQuoteNumber < 1 || firstQuoteNumber > 999_999_999) {
      throw new ScriptError("--first-quote has to be a whole number.");
    }
    const id = newId("org");
    await inTransaction(db, async (tx) => {
      await createOrganization(tx, { id, brand: brand.data, people: managers(given.manager), firstQuoteNumber });
      await onRecord(tx, id, "organization.created");
      await addAddresses(tx, id, inbound);
    });
    say(`${brand.data.name} is set up, and empty. Its first quote will be Q-${firstQuoteNumber}.`);
    if (!given.manager) say("Nobody can allow a price under the floor yet. PUT /people adds a manager.");
    say(`Next, make a key: npm run api:key -- --organization ${id} --name "Setup" --scopes read,write,admin`);
    return print(id);
  }

  const [there] = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.name, DEFAULT_BRAND.name));
  if (there && !given.again) {
    throw new ScriptError(`The demo is here already, as ${there.id}. Add --again for another copy.`);
  }
  const id = newId("org");
  await inTransaction(db, async (tx) => {
    await createDemoOrganization(tx, id, new Date());
    await onRecord(tx, id, "organization.created", { demo: true });
    await addAddresses(tx, id, inbound);
  });
  const [[parts], [accounts], [requests]] = await Promise.all(
    [items, customers, documents].map((table) =>
      db.select({ n: count() }).from(table).where(eq(table.organizationId, id)),
    ),
  );
  say(`${DEFAULT_BRAND.name} is here with ${parts.n} items, ${accounts.n} accounts and ${requests.n} requests.`);
  say(`Next, make a key: npm run api:key -- --organization ${id} --name "Trial" --scopes read,write,admin`);
  print(id);
});

const onRecord = (tx: Db, id: string, action: Change["action"], detail?: Change["detail"]) =>
  recordChanges(tx, { organizationId: id, by: BY }, [{ action, targetId: id, detail }]);

async function addAddresses(tx: Db, organizationId: string, addresses: string[]): Promise<void> {
  for (const address of addresses) {
    if (!(await addInboundAddress(tx, organizationId, address))) {
      throw new ScriptError(`${address} belongs to another organization. Nothing was changed.`);
    }
  }
  if (addresses.length > 0) {
    await onRecord(tx, organizationId, "organization.addresses-added", { count: addresses.length });
  }
}

function managers(name: string | undefined): Person[] {
  if (!name?.trim()) return [];
  const id = name.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, "") || "manager";
  return [{ id, name: name.trim(), role: "manager", title: "Manager", branch: "RFD" }];
}
