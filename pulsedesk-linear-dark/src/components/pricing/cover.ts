import type { Lexicon, RoiInputs, VerticalId } from "@/lib/types";

/*
 * The one question an owner asks about a price: how long does one job pay for it?
 * It uses the same average job and margin as the ROI page, so changing them there changes
 * them here, and every answer is rounded against us.
 */

const DAYS_PER_MONTH = 365 / 12;
const EPSILON = 1e-9;

export interface Cover {
  /** What one average win leaves after costs. */
  profit: number;
  /** Months of the plan it pays for. 0 when it leaves nothing. */
  months: number;
  /** Wins a month that pay for the plan. Null when no number of them would. */
  winsAMonth: number | null;
}

export function coverOf(
  monthly: number,
  { avgTicket, marginPct }: Pick<RoiInputs, "avgTicket" | "marginPct">,
): Cover {
  const profit = (avgTicket * marginPct) / 100;
  return {
    profit,
    months: profit / monthly,
    winsAMonth: profit > 0 ? Math.ceil(monthly / profit - EPSILON) : null,
  };
}

/** What one win is called next to a price. */
export const WIN: Record<VerticalId, { one: string; short: string; when?: string }> = {
  roofing: { one: "One average job", short: "job" },
  medspa: { one: "One average first visit", short: "visit" },
  "injury-law": { one: "One average case", short: "case", when: "once it settles" },
  "auto-body": { one: "One average repair", short: "repair" },
  cleaning: { one: "One average contract", short: "contract" },
};

const WORDS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const inWords = (count: number) => WORDS[count] ?? count.toLocaleString("en-US");
const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Down to the half month, the way it is said: "two and a half months". In days below one. */
export function sayMonths(months: number): string {
  const halves = Math.floor(months * 2 + EPSILON);
  if (halves < 2) {
    const days = Math.floor(months * DAYS_PER_MONTH + EPSILON);
    if (days < 1) return months > 0 ? "less than a day" : "nothing";
    return days === 1 ? "one day" : `${days} days`;
  }
  if (halves === 2) return "a month";
  if (halves === 3) return "a month and a half";
  const whole = Math.floor(halves / 2);
  if (whole > 12) return `${inWords(whole)} months`;
  return `${inWords(whole)}${halves % 2 ? " and a half" : ""} months`;
}

/** The line that matters: "One average job pays for two months of the Front desk plan." */
export function coverLine(
  { months, winsAMonth }: Cover,
  id: VerticalId,
  words: Pick<Lexicon, "win" | "winPlural">,
  plan?: string,
): string {
  const { one, when } = WIN[id];
  const ofPlan = plan ? `the ${plan} plan` : null;
  const end = when ? `, ${when}.` : ".";
  if (winsAMonth === null) {
    return `On these numbers ${one.toLowerCase()} leaves nothing to pay for ${ofPlan ?? "it"} with.`;
  }
  if (months >= 1) {
    return `${one} pays for ${sayMonths(months)}${ofPlan ? ` of ${ofPlan}` : ""}${end}`;
  }
  const wins = `${capital(inWords(winsAMonth))} ${words.winPlural} a month`;
  return `${wins} pay for ${ofPlan ?? "it"}${end}`;
}
