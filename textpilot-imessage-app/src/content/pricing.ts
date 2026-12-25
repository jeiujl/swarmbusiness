/**
 * One source of truth for plans. The pricing section, the assistant's own
 * answers and the ROI calculator all read from here.
 *
 * PLACEHOLDER: prices, limits and plan names are proposals, not a live offer.
 */
export type PlanId = "free" | "plus" | "household";

export type Plan = {
  id: PlanId;
  name: string;
  /** Dollars per month, billed monthly. */
  monthly: number;
  /** Dollars per month, billed yearly. */
  yearly: number;
  summary: string;
  features: string[];
  cta: string;
};

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    monthly: 0,
    yearly: 0,
    summary: "See if it sticks.",
    features: ["50 texts a month", "Reminders, lists and lookups", "Remembers up to 25 things"],
    cta: "Start free",
  },
  {
    id: "plus",
    name: "Plus",
    monthly: 12,
    yearly: 9,
    summary: "For everything you’d hand to an assistant.",
    features: [
      "Unlimited texts",
      "Bookings, bill splits and price watches",
      "Connects to your calendar, mail and tasks",
      "Remembers as much as you tell it",
    ],
    cta: "Join for Plus",
  },
  {
    id: "household",
    name: "Household",
    monthly: 20,
    yearly: 16,
    summary: "One assistant the whole home can text.",
    features: ["Everything in Plus, for up to 5 people", "Shared lists and calendar", "Private threads stay private"],
    cta: "Join for Household",
  },
];

export const planById = (id: PlanId) => PLANS.find((p) => p.id === id)!;
export const yearlyTotal = (p: Plan) => p.yearly * 12;
