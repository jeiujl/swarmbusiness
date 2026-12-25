/**
 * Builds the modeled demo dataset. Run `npm run seed` after changing any input.
 * The output is deterministic: the same inputs always write the same files.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { buildDemoTables } from "./build";
import { toRecordLines } from "./record-lines";

const out = new URL("../../src/data/demo/", import.meta.url);
mkdirSync(out, { recursive: true });

const tables = buildDemoTables();
for (const [table, rows] of Object.entries(tables)) {
  writeFileSync(new URL(`${table}.json`, out), toRecordLines(rows));
  console.log(`${table.padEnd(14)}${String(rows.length).padStart(6)}`);
}
