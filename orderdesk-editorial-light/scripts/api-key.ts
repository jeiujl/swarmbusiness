import { parseArgs } from "node:util";
import { SCOPES, type Scope } from "@/server/domain";
import { NewApiKey } from "@/server/api/schemas";
import { atTheDesk, chooseOrganization, openDatabase, print, runScript, say, ScriptError } from "@/server/script";
import { createKey, listKeys, revokeKey } from "@/server/services/keys";

const HELP = `Makes, lists and revokes API keys in the database in DATABASE_URL.

  npm run api:key -- --name "ERP nightly sync" --scopes read,write
      --scopes admin                  read, write or admin; none of them includes another
      --person dale                   everything done with the key is this person's work
      --days 90                       it stops working by itself after so many days
      --organization org_...          needed when the database has more than one

  npm run api:key -- --list
  npm run api:key -- --revoke key_...

The key itself is shown once, and only its hash is kept. It goes to stdout by itself, so
npm run -s api:key -- --name "ERP" --scopes read > key.txt writes a file with nothing else in it.`;

const DAY = 24 * 60 * 60 * 1000;

runScript(async () => {
  const { values: given } = parseArgs({
    options: {
      help: { type: "boolean", short: "h" },
      name: { type: "string" },
      scopes: { type: "string", default: "read,write" },
      person: { type: "string" },
      days: { type: "string" },
      organization: { type: "string" },
      list: { type: "boolean" },
      revoke: { type: "string" },
    },
  });
  if (given.help || (!given.list && !given.revoke && !given.name)) return say(HELP);

  const db = await openDatabase();
  const organization = await chooseOrganization(db, given.organization);

  if (given.list) {
    const keys = await atTheDesk(db, organization.id, listKeys);
    if (keys.length === 0) say(`${organization.name} has no keys yet.`);
    const rows = keys.map(({ id, prefix, name, scopes, lastUsedAt, expiresAt, revokedAt }) => {
      const state = revokedAt
        ? "revoked"
        : expiresAt && expiresAt <= new Date()
          ? "expired"
          : lastUsedAt
            ? `last used ${lastUsedAt.toISOString().slice(0, 10)}`
            : "never used";
      return [id, `${prefix}...`, scopes.join(","), state, name];
    });
    const widths = [0, 1, 2, 3, 4].map((column) => Math.max(...rows.map((row) => row[column].length)));
    for (const row of rows) print(row.map((cell, column) => cell.padEnd(widths[column])).join("  ").trimEnd());
    return;
  }

  if (given.revoke) {
    const id = given.revoke;
    await atTheDesk(db, organization.id, (desk) => revokeKey(desk, id));
    return say(`${id} no longer works.`);
  }

  const days = given.days === undefined ? null : Number(given.days);
  if (days !== null && !(days > 0 && days <= 3650)) throw new ScriptError("--days has to be a number from 1 to 3650.");
  const scopes = given.scopes.split(",").map((scope) => scope.trim());
  const unknown = scopes.find((scope) => !(SCOPES as readonly string[]).includes(scope));
  if (unknown !== undefined) throw new ScriptError(`There is no scope "${unknown}". Use ${SCOPES.join(", ")}.`);
  const wanted = NewApiKey.safeParse({ name: given.name, scopes: scopes as Scope[], personId: given.person });
  if (!wanted.success) throw new ScriptError(`The ${String(wanted.error.issues[0].path[0])}: ${wanted.error.issues[0].message}`);

  const { row, token } = await atTheDesk(db, organization.id, async (desk) => {
    const expiresAt = days === null ? null : new Date(desk.now.getTime() + days * DAY);
    const made = await createKey(
      desk.db,
      organization.id,
      { ...wanted.data, expiresAt },
      { createdBy: desk.caller.by, sandbox: false },
    );
    await desk.audit("key.created", made.row.id, { scopes: made.row.scopes, personId: made.row.personId });
    return made;
  });
  say(`${row.id} for ${organization.name}, ${row.scopes.join(" and ")}. This is the only time it is shown:`);
  print(token);
});
