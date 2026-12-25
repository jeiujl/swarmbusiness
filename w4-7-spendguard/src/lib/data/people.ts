import type { Person } from "@/lib/types";

/** People who may decide purchases. The first is signed in when the demo opens. */
export const REVIEWERS = [
  { id: "marisol-vega", name: "Marisol Vega", title: "Controller" },
  { id: "tobias-lindqvist", name: "Tobias Lindqvist", title: "Chief Financial Officer" },
  { id: "ifeoma-okafor", name: "Ifeoma Okafor", title: "Director of Procurement" },
] as const satisfies readonly Person[];

export type ReviewerId = (typeof REVIEWERS)[number]["id"];

export function reviewerName(id: ReviewerId): string {
  return REVIEWERS.find((person) => person.id === id)?.name ?? id;
}
