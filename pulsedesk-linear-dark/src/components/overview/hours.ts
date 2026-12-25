/** When leads arrive, against when anybody is there to pick up. */

import type { BusinessProfile } from "@/lib/types";

export interface HourShare {
  /** 0 to 23. */
  hour: number;
  /** 0 to 1, of all leads. */
  share: number;
  isOpen: boolean;
}

export function hourShares(
  leadsByHour: number[],
  { openHour, closeHour }: Pick<BusinessProfile, "openHour" | "closeHour">,
): HourShare[] {
  const total = leadsByHour.reduce((sum, value) => sum + value, 0) || 1;
  return leadsByHour.map((value, hour) => ({
    hour,
    share: value / total,
    isOpen: hour >= Math.floor(openHour) && hour < Math.ceil(closeHour),
  }));
}

export function closedShare(hours: HourShare[]): number {
  return hours.reduce((sum, { share, isOpen }) => sum + (isOpen ? 0 : share), 0);
}

const FRACTIONS = [
  { value: 1 / 2, words: "Half of leads come in" },
  { value: 2 / 5, words: "2 in 5 leads come in" },
  { value: 1 / 3, words: "A third of leads come in" },
  { value: 3 / 10, words: "3 in 10 leads come in" },
  { value: 1 / 4, words: "A quarter of leads come in" },
  { value: 1 / 5, words: "1 in 5 leads comes in" },
  { value: 1 / 6, words: "1 in 6 leads comes in" },
  { value: 1 / 10, words: "1 in 10 leads comes in" },
];

/** A fraction somebody can say out loud when one is close enough, otherwise the percentage. */
export function leadsComeIn(share: number): string {
  const off = (value: number) => Math.abs(value - share);
  const nearest = FRACTIONS.toSorted((a, b) => off(a.value) - off(b.value))[0];
  return off(nearest.value) <= 0.015
    ? nearest.words
    : `${Math.round(share * 100)}% of leads come in`;
}
