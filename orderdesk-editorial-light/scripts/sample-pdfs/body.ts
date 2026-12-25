/**
 * Every sample PDF takes its words from the request's own text, so a file
 * dragged into the app says exactly what the seeded request says.
 */

/** The text cut at blank lines, each part into its rows. */
export const blocks = (body: string): string[][] =>
  body.split(/\n\s*\n/).map((part) => part.split("\n"));

/** A row cut where its columns are: at two or more spaces. */
export const cells = (row: string): string[] => row.trim().split(/\s{2,}/);

/** The words alone, for comparing a finished file with the text it came from. */
export const words = (text: string): string => text.replace(/\s+/g, " ").trim();
