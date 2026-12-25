import type { DeskId } from "@/config/rate-card";

/**
 * The invented company behind the review desk and the sample statement. Every place that
 * shows its data says it is a sample.
 */
export const sampleClient = {
  name: "Harbour Supply",
  about: "An invented building-supply distributor in Toronto that uses all four desks",
  timeZone: "America/Toronto",
  /** Who checks the work at our end. */
  reviewers: ["Mira", "Theo", "Priya"],
} as const;

/** Letters that open a job number, by desk: DOC-1042. */
export const jobPrefix: Record<DeskId, string> = {
  leads: "LED",
  documents: "DOC",
  onboarding: "ONB",
  prospecting: "PRO",
};
