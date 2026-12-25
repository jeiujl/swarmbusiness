import { FEEDS } from "../../src/lib/data/adapters";
import { CREDITS, DEMO_ORIGINS, ORIGIN_KINDS } from "../../src/lib/data/provenance";
import { describeColumn, SCHEMAS } from "../../src/lib/data/schema";
import { integer } from "../../src/lib/format";
import { TABLE_IDS } from "../../src/lib/types";
import { shapes } from "./inputs";
import { WRITTEN_VACANCIES } from "./written-vacancies";

/** The parts of docs/DATA.md that repeat what the code says. `npm run seed` writes them. */
const SECTIONS: Record<string, () => string> = {
  columns: () => TABLE_IDS.map(columnsOf).join("\n\n"),
  origins: () =>
    table(
      ["Part", "Kind", "Where it comes from"],
      DEMO_ORIGINS.map(({ kind, part, origin }) => [part, ORIGIN_KINDS[kind].label, origin]),
    ),
  credits: () =>
    CREDITS.map(
      ({ source, used, statement, link }) => `- **[${source}](${link.url})**: ${used} ${statement}`,
    ).join("\n"),
  storefronts: () =>
    table(
      ["Storefront", "Neighborhood", "What it tests"],
      WRITTEN_VACANCIES.map(({ address, areaId, why, details }) => [
        [address, details.unit].filter(Boolean).join(", "),
        shapes.find(({ id }) => id === areaId)?.name ?? areaId,
        why,
      ]),
    ),
  feeds: () =>
    FEEDS.map(({ label, publisher, table: fills, gives, lacks, licence, documentation, tested }) =>
      [
        `#### ${label}`,
        "",
        `Fills \`${fills}\`. Published by ${publisher}. License: [${licence.name}](${licence.url}). [Documentation](${documentation}).`,
        "",
        `- **Gives:** ${gives}`,
        `- **Lacks:** ${lacks}`,
        `- **Tested:** ${tested}`,
        `- **Credit to show:** ${licence.attribution}`,
      ].join("\n"),
    ).join("\n\n"),
};

function columnsOf(id: (typeof TABLE_IDS)[number]): string {
  const { row, maxRows, columns } = SCHEMAS[id];
  return [
    `#### ${id}`,
    "",
    `${row} Up to ${integer(maxRows)} rows.`,
    "",
    table(
      ["Column", "Unit", "Example", "What it holds", "When it is missing", "Also read"],
      columns.map(describeColumn).map((column) => [
        `\`${column.name}\`${column.required ? " (required)" : ""}`,
        column.unit,
        column.example,
        [column.description, column.accepts].filter(Boolean).join(" "),
        column.missing,
        column.aliases.join(", "),
      ]),
    ),
  ].join("\n");
}

function table(head: string[], rows: string[][]): string {
  const line = (cells: string[]) => `| ${cells.map((cell) => cell.replace(/\|/g, "\\|")).join(" | ")} |`;
  return [line(head), line(head.map(() => "---")), ...rows.map(line)].join("\n");
}

/** Replaces the text between `<!-- seed:name -->` and `<!-- /seed:name -->`. */
export function fillDataDoc(doc: string): string {
  return Object.entries(SECTIONS).reduce((text, [name, write]) => {
    const [start, end] = [`<!-- seed:${name} -->`, `<!-- /seed:${name} -->`];
    const [from, to] = [text.indexOf(start), text.indexOf(end)];
    if (from < 0 || to < from) throw new Error(`docs/DATA.md has no section "${name}"`);
    return `${text.slice(0, from + start.length)}\n\n${write()}\n\n${text.slice(to)}`;
  }, doc);
}
