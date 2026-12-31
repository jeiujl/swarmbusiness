import { AsyncLocalStorage } from "node:async_hooks";

/**
 * What the call at hand has done for good so far. When it fails, its answer says
 * so, and never that nothing was changed once something was saved or sent.
 *
 * Transactions note by themselves that they were saved. Work that reaches outside
 * says what is certain in words of its own.
 */

interface Progress {
  saved: boolean;
  /** One or more whole sentences. */
  known: string | null;
}

const calls = new AsyncLocalStorage<Progress>();

export const withProgress = <T>(work: () => Promise<T>): Promise<T> => calls.run({ saved: false, known: null }, work);

export function noteSaved(): void {
  const progress = calls.getStore();
  if (progress) progress.saved = true;
}

/** Replaces what was known before, so it has to say all that matters. */
export function nowKnown(sentence: string): void {
  const progress = calls.getStore();
  if (progress) progress.known = sentence;
}

/** For whoever hears that the call failed. Null when it has done nothing so far. */
export function whatHappened(): string | null {
  const { saved, known } = calls.getStore() ?? { saved: false, known: null };
  return known ?? (saved ? "Part of it was saved: read it again before you repeat the call." : null);
}
