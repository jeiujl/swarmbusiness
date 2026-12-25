/** JSON with one record per line, so a diff shows exactly which records changed. */
export const toRecordLines = (rows: readonly unknown[]) =>
  `[\n${rows.map((row) => JSON.stringify(row)).join(",\n")}\n]\n`;
