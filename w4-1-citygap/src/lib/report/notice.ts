import * as format from "../format";
import { TABLE_IDS, type DatasetSource } from "../types";

/** The wording is fixed. Every screen, report and export that carries demo data shows it. */
export const MODELED_DATA_NOTICE = "Modeled demo data — not official statistics.";

/** Says where the numbers come from. Reports and exported files print the same words as the badge. */
export function datasetNotice(source: DatasetSource): string {
  if (source.kind === "demo") return MODELED_DATA_NOTICE;
  const imported = `Imported dataset: ${source.filename ?? "your file"}`;
  const remaining = TABLE_IDS.length - (source.importedTables?.length ?? TABLE_IDS.length);
  return remaining > 0
    ? `${imported}, with modeled demo data in ${format.plural(remaining, "table")}`
    : imported;
}
