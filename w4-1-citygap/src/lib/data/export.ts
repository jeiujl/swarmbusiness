import { toCsv, type CsvValue } from "../export/csv";
import { datasetNotice } from "../report/notice";
import { TABLE_IDS, type Dataset, type TableId } from "../types";
import { isNumeric, SCHEMAS, type Cells, type CellValue, type TableRecords } from "./schema";
import { guardApostrophe } from "./text";

/** Files that `reviewImport` reads back without a difference. */

function cellsOf<T extends TableId>(table: T, dataset: Dataset): Cells[] {
  const rows = dataset[table] as TableRecords[T][];
  return rows.map(SCHEMAS[table].toCells);
}

function csvValue(value: CellValue | undefined): CsvValue {
  if (value === undefined || typeof value === "number") return value;
  return guardApostrophe(typeof value === "string" ? value : value.join("; "));
}

function cellsToCsv(table: TableId, rows: Cells[]): string {
  return toCsv(
    SCHEMAS[table].columns.map(({ key }) => ({ header: key, value: (cells: Cells) => csvValue(cells[key]) })),
    rows,
  );
}

export function tableToCsv(table: TableId, dataset: Dataset): string {
  return cellsToCsv(table, cellsOf(table, dataset));
}

/** The header row with one example below it, to be replaced. */
export function templateCsv(table: TableId): string {
  return cellsToCsv(table, [
    Object.fromEntries(SCHEMAS[table].columns.map(({ key, example }) => [key, example])),
  ]);
}

/** The shape of a JSON bundle, with one record of one table and only what that record needs. */
export function jsonExample(table: TableId): string {
  const cells = SCHEMAS[table].columns
    .filter(({ required }) => required)
    .map((column) => `      ${JSON.stringify(column.key)}: ${isNumeric(column) ? column.example : JSON.stringify(column.example)}`);
  return `{\n  "city": "Toronto",\n  "${table}": [\n    {\n${cells.join(",\n")}\n    }\n  ]\n}`;
}

/** All four tables in one file, one record per line, under the same column names as the CSV files. */
export function datasetToJson(dataset: Dataset): string {
  const tables = TABLE_IDS.map((table) => {
    const records = cellsOf(table, dataset).map((cells) => `    ${JSON.stringify(cells)}`);
    return `  ${JSON.stringify(table)}: [\n${records.join(",\n")}\n  ]`;
  });
  const head = [
    `  "notice": ${JSON.stringify(datasetNotice(dataset.source))}`,
    `  "city": ${JSON.stringify(dataset.city)}`,
  ];
  return `{\n${[...head, ...tables].join(",\n")}\n}\n`;
}
