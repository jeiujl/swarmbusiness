/**
 * Playback runs on two clocks. The caller's clock is what the texts are stamped with. The playback
 * clock is what the visitor sits through, and it is much faster everywhere except the text-back wait.
 */

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The phone rings this long on screen, however long it rang in the shop. */
export const RING_MS = 3000;

/** What a sales call has patience for. Longer conversations are played faster to fit. */
export const LONGEST_RUN_MS = 45_000;

/**
 * The most a conversation is sped up. An owner who adds ten questions gets a longer run, not one that
 * nobody can read.
 */
export const FASTEST_PACE = 0.7;

/** The pause between a text and what RingBack works out from it. */
export const BEAT_MS = 700;

/** How long a silence lasts on screen, however many minutes it stands for. */
export const SILENCE_MS = 3000;

/** Long enough to read a text that just arrived before the next one starts. */
export const readingMs = (text: string) => clamp(700 + text.length * 18, 1000, 3200);

/** How long the typing dots show. */
export const typingMs = (text: string) => clamp(550 + text.length * 8, 750, 1500);

/** Seconds RingBack takes to write a text, on the caller's clock. */
export const writingSec = (text: string) => clamp(Math.round(3 + text.length / 30), 4, 9);
