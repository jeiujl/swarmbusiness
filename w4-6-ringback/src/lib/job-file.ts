import type { JobFile, LostReason, Quote } from "./types";

/** How much fits in a job's file. Long enough for real notes, short enough for a browser to keep. */
export const JOB_FILE_LIMITS = {
  /** Lines in the log. The oldest go first. */
  entries: 200,
  /** Characters in one line of the log. */
  entry: 600,
  quoteLines: 12,
  quoteLabel: 80,
  quoteNote: 400,
  /** Dollars on one line of a quote, up or down. */
  amount: 1_000_000,
} as const;

/** A file as it is stored: a field that is missing was never touched. */
export type JobFiles = Readonly<Record<string, Partial<JobFile>>>;

const EMPTY: JobFile = { log: [], quote: null, lostReason: null, callAt: null };

const complete = new WeakMap<Partial<JobFile>, JobFile>();

/**
 * Everything on file about one job, blank for a job nobody has worked on. The same stored file gives the
 * same object, so React only redraws what changed. Ids come out of links, so inherited names do not
 * count.
 */
export function fileOf(files: JobFiles, jobId: string): JobFile {
  const stored = Object.hasOwn(files, jobId) ? files[jobId] : undefined;
  if (!stored) return EMPTY;
  const file = complete.get(stored) ?? { ...EMPTY, ...stored };
  complete.set(stored, file);
  return file;
}

/** How often somebody has rung this customer. */
export function callsMade(file: Pick<JobFile, "log">): number {
  return file.log.filter(({ kind }) => kind === "call").length;
}

/** What a quote comes to. Never below zero, whatever the discount. */
export function quoteTotal({ lines }: Pick<Quote, "lines">): number {
  return Math.max(
    0,
    lines.reduce((total, { amount }) => total + amount, 0),
  );
}

/** Why a job was lost, or null while it is not. A reason left over from before does not count. */
export function lostBecause(
  job: { id: string; status: string },
  files: JobFiles,
): LostReason | null {
  return job.status === "lost" ? fileOf(files, job.id).lostReason : null;
}
