import { datasetToJson, tableToCsv, templateCsv } from "@/lib/data/export";
import { csvFileName, downloadText } from "@/lib/export";
import type { Dataset, TableId } from "@/lib/types";

export function downloadTable(table: TableId, dataset: Dataset): void {
  downloadText(csvFileName(table, dataset.city, new Date()), tableToCsv(table, dataset));
}

/** All four tables in one file, named like the CSV exports. */
export function downloadDataset(dataset: Dataset): void {
  const name = csvFileName("dataset", dataset.city, new Date()).replace(/\.csv$/, ".json");
  downloadText(name, datasetToJson(dataset), "application/json");
}

export function downloadTemplate(table: TableId): void {
  downloadText(`citygap-${table}-template.csv`, templateCsv(table));
}
