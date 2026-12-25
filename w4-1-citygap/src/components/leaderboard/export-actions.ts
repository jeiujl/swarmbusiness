"use client";

import { toast } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { csvFileName, downloadText, leaderboardCsv, neighborhoodGapsCsv } from "@/lib/export";
import * as format from "@/lib/format";
import type { RankedRow } from "@/lib/report/leaderboard-view";
import { datasetNotice } from "@/lib/report/notice";

/** Saves the rows as a file, in the order given. */
export function exportRows(model: CityModel, rows: RankedRow[]): void {
  const { city, source } = model.dataset;
  downloadText(
    csvFileName("leaderboard", city, new Date()),
    leaderboardCsv(rows, datasetNotice(source)),
  );
  toast(`Exported ${format.plural(rows.length, "row")}`);
}

/** Saves demand, capture and leakage for every neighborhood and category. */
export function exportNeighborhoodGaps(model: CityModel): void {
  const { city, source, neighborhoods } = model.dataset;
  downloadText(
    csvFileName("neighborhood gaps", city, new Date()),
    neighborhoodGapsCsv(model, datasetNotice(source)),
  );
  toast(`Exported the spending gaps of ${format.plural(neighborhoods.length, "neighborhood")}`);
}
