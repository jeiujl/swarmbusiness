import type { QueueItem } from "@/lib/ledger/types";

/** The morning the review desk opens on. Fixed, so the sample always reads the same. */
export const queueDay = { date: "2026-12-01", label: "Tuesday, December 1" } as const;

/** Open jobs for the sample client, newest first. */
export const queue: readonly QueueItem[] = [];
