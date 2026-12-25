import { formatDollars } from "@/lib/money";
import type { Cents, PolicyRules, Vendor } from "@/lib/types";
import type { Sentence, Words } from "../check";
import type { Facts } from "../facts";
import { count, day, price, shortName } from "./phrases";

export const blocked = ({ vendor }: Facts): Words => ({
  finding: () => `${vendor.name} is on the blocked list, so no agent may buy from it.`,
  headline: () => "Blocked vendor",
});

export const notBlocked = ({ vendor }: Facts): Sentence => () => `${vendor.name} is not on the blocked list.`;

export const alreadyBlocked: Sentence = () => "Not needed, because the vendor is blocked.";

export const listed = ({ vendor }: Facts): Sentence => () => `${vendor.name} is on the approved list.`;

export const notListed = ({ vendor }: Facts, allowUnderCents: Cents): Words => ({
  finding: () =>
    allowUnderCents > 0
      ? `${vendor.name} is not on the approved list, and only purchases under ${formatDollars(allowUnderCents)} may skip it.`
      : `${vendor.name} is not on the approved list.`,
  headline: () => "Vendor is not on the approved list",
});

export const smallEnough = ({ vendor }: Facts, allowUnderCents: Cents): Sentence => () =>
  `${vendor.name} is not on the approved list, which is fine for purchases under ${formatDollars(allowUnderCents)}.`;

export const imitation = ({ vendor }: Facts, imitated: Vendor): Words => ({
  finding: () =>
    `${vendor.name} is not on the approved list, and its name is almost the same as ${imitated.name}, which is.`,
  headline: () => `Name imitates ${imitated.name}, an approved vendor`,
});

export const firstPurchase = ({ company, vendor }: Facts, rule: PolicyRules["newVendor"]): Words => ({
  finding: () => {
    const over = rule.thresholdCents > 0 ? ` over ${formatDollars(rule.thresholdCents)}` : "";
    const outcome = rule.action === "DENY" ? "are not allowed" : "need a person";
    return `Nobody at ${shortName(company)} has bought from ${vendor.name} before, and first purchases${over} ${outcome}.`;
  },
  headline: () => `First purchase from ${vendor.name}`,
});

export const smallFirstPurchase = (facts: Facts, thresholdCents: Cents): Sentence => () =>
  `This is the first purchase from ${facts.vendor.name}, ` +
  `and ${price(facts)} is within the ${formatDollars(thresholdCents)} allowed for one.`;

export const familiar = ({ company, vendor, vendorPurchases, request }: Facts): Sentence => () => {
  const first = day(vendorPurchases[0].request.submittedAt, request.submittedAt);
  return vendorPurchases.length === 1
    ? `${shortName(company)} has bought from ${vendor.name} once before, on ${first}.`
    : `${shortName(company)} has bought from ${vendor.name} ${count(vendorPurchases.length, "time")} since ${first}.`;
};
