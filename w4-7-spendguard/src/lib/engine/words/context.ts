import { formatDollars, formatPercent } from "@/lib/money";
import { formatTime, formatWeekday } from "@/lib/time";
import type { Cents, CheckEvidence, PolicyRules } from "@/lib/types";
import type { Check, Sentence, Words } from "../check";
import type { Facts } from "../facts";
import { hourWords, price } from "./phrases";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const workingHours = (facts: Facts): Sentence => () => `${submitted(facts)}, during working hours.`;

export const smallOffHours = (facts: Facts, aboveCents: Cents): Sentence => () =>
  `${submitted(facts)}, outside working hours, ` +
  `but ${price(facts)} is not over the ${formatDollars(aboveCents)} where this check starts.`;

export const offHours = (facts: Facts, rule: PolicyRules["businessHours"], isDayOff: boolean): Words => ({
  finding: () =>
    isDayOff
      ? `${submitted(facts)}, and weekends are outside working hours.`
      : `${submitted(facts)}, outside the ${hourWords(rule.startHour)} to ${hourWords(rule.endHour)} working day.`,
  headline: () =>
    isDayOff
      ? `Submitted on a ${DAYS[facts.submitted.weekday]}, outside working hours`
      : `Submitted at ${formatTime(facts.request.submittedAt)}, outside working hours`,
});

const submitted = ({ request, company }: Facts): string =>
  `It was submitted at ${formatTime(request.submittedAt)} ${company.timeZoneLabel} on ${formatWeekday(request.submittedAt)}`;

type Confidence = Extract<CheckEvidence, { kind: "confidence" }>;

export const enoughConfidence = ({ value, minimum }: Confidence): Sentence => () =>
  `Confidence is ${formatPercent(value)}, and approving without a person takes ${formatPercent(minimum)}.`;

export const lowConfidence = ({ value, minimum }: Confidence): Words => ({
  finding: () =>
    `No rule objects, but confidence is only ${formatPercent(value)}, ` +
    `and approving without a person takes ${formatPercent(minimum)}.`,
  headline: () => "Too little evidence to approve without a person",
});

export const alreadyDecided = (others: Check[]): Sentence => () =>
  others.some((check) => check.status === "deny")
    ? "Not needed, because another check already denies this."
    : "Not needed, because another check already sends this to a person.";
