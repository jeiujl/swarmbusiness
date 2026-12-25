/**
 * Twelve columns from a small laptop up, one below that. The screen and the blanks it starts with
 * share this, so nothing moves when the numbers arrive.
 */
export const GRID = "grid gap-3.5 lg:grid-cols-12";

export const SPANS = {
  headline: "lg:col-span-12",
  overTime: "lg:col-span-8",
  afterHours: "lg:col-span-4",
  kinds: "lg:col-span-7",
  week: "lg:col-span-5 lg:row-span-2",
  endings: "lg:col-span-7",
  speed: "lg:col-span-12 xl:col-span-6",
  counted: "lg:col-span-12 xl:col-span-6",
} as const;
