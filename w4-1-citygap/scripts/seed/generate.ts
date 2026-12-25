/**
 * Writes everything that is generated: the modeled demo dataset, the sample files and the tables
 * in docs/DATA.md. Run `npm run seed` after changing any input. The same inputs always write the
 * same files.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadDemoFromDisk } from "../load-demo";
import { buildDemoTables } from "./build";
import { fillDataDoc } from "./data-doc";
import { toRecordLines } from "./record-lines";
import { buildSamples } from "./samples";

const root = new URL("../../", import.meta.url);

function write(folder: string, name: string, content: string): void {
  mkdirSync(new URL(folder, root), { recursive: true });
  writeFileSync(new URL(name, new URL(folder, root)), content);
}

for (const [table, rows] of Object.entries(buildDemoTables())) {
  write("src/data/demo/", `${table}.json`, toRecordLines(rows));
  console.log(`${table.padEnd(14)}${String(rows.length).padStart(6)}`);
}

const samples = buildSamples(loadDemoFromDisk().dataset);
for (const [name, content] of samples) {
  write("samples/", name, content);
  write("public/samples/", name, content);
}
console.log(`${"sample files".padEnd(14)}${String(samples.size).padStart(6)}`);

const doc = new URL("docs/DATA.md", root);
writeFileSync(doc, fillDataDoc(readFileSync(doc, "utf8")));
