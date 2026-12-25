import type { VerticalConfig } from "@/lib/types";
import { scripts } from "./scripts";

/**
 * 22 people, 5 of them attorneys. Nobody quotes a price here: the client signs a fee
 * agreement and the firm keeps a percentage of what it recovers, about 14 months later.
 * Every dollar figure in this industry is an internal estimate of a future fee.
 */
export const config: VerticalConfig = {
  id: "injury-law",
  label: "Personal injury law",
  shortLabel: "Injury law",
  icon: "scale",
  business: {
    name: "Ostrander Pell Injury Law",
    city: "Tampa",
    state: "FL",
    phone: "(813) 555-0100",
    ownerName: "Judith Ostrander",
    ownerRole: "Managing partner",
    agentName: "Avery",
    hoursLabel: "Mon to Fri 8 AM to 6 PM, Sat 10 AM to 2 PM by phone",
    openHour: 8,
    closeHour: 18,
    serviceArea: "Tampa and Hillsborough County",
  },
  lexicon: {
    customer: "client",
    customerPlural: "clients",
    booking: "consult",
    bookingPlural: "consults",
    win: "signed case",
    winPlural: "signed cases",
    valueLabel: "Est. fee (internal)",
    quote: "fee agreement",
    quotePlural: "fee agreements",
  },
  stageLabels: {
    new: "New lead",
    qualified: "Wanted",
    booked: "Consult set",
    quoted: "Retainer out",
    won: "Signed up",
    lost: "Lost",
  },
  // A third of the typical recovery. For sizing a card only, never shown to a caller.
  services: [
    { id: "soft-tissue", name: "Car crash, soft tissue", low: 330, high: 6700, unit: "est. fee, internal", durationMin: 30, popular: true },
    { id: "fracture", name: "Car crash, fracture or disc", low: 6700, high: 33300, unit: "est. fee, internal", durationMin: 30, popular: true },
    { id: "uninsured", name: "Uninsured motorist claim", low: 3300, high: 33300, unit: "est. fee, internal", durationMin: 30 },
    { id: "truck", name: "Truck or commercial vehicle", low: 50000, high: 333000, unit: "est. fee, internal", durationMin: 60 },
    { id: "motorcycle", name: "Motorcycle crash", low: 16700, high: 66700, unit: "est. fee, internal", durationMin: 30 },
    { id: "rideshare", name: "Rideshare passenger", low: 8300, high: 83300, unit: "est. fee, internal", durationMin: 30 },
    { id: "pedestrian", name: "Pedestrian or cyclist", low: 16700, high: 100000, unit: "est. fee, internal", durationMin: 30 },
    { id: "fall", name: "Slip, trip and fall", low: 5000, high: 16700, unit: "est. fee, internal", durationMin: 30, popular: true },
    { id: "dog-bite", name: "Dog bite", low: 5000, high: 28300, unit: "est. fee, internal", durationMin: 30 },
    { id: "wrongful-death", name: "Wrongful death", low: 166700, high: 833300, unit: "est. fee, internal", durationMin: 60 },
  ],
  team: [
    { id: "judith", name: "Judith Ostrander", role: "Managing partner" },
    { id: "simon", name: "Simon Pell", role: "Partner" },
    { id: "nicole", name: "Nicole Farnham", role: "Intake director" },
    { id: "yadira", name: "Yadira Colón", role: "Intake, English and Spanish" },
    { id: "desmond", name: "Desmond Ellery", role: "Case manager" },
  ],
  benchmarks: {
    // Average fee per signed case, before costs and long before it is paid.
    avgTicket: 12000,
    monthlyLeads: 220,
    // Missed, or answered late.
    missedPct: 28,
    // Of the leads the firm wants.
    closePct: 72,
    // Law firms are quick in office hours. The tail is nights and weekends.
    beforeResponseMin: [
      3, 5, 8, 11, 13, 17, 24, 38, 61, 94, 150, 260, 540, 790, 980, 1460, 2650, 3480,
    ],
    leadsByHour: [
      1.1, 0.9, 0.8, 0.5, 0.4, 0.6, 1.2, 2.4, 6.8, 8.6, 8.4, 7.6, 7.2, 7, 7.4, 8.2, 8.8, 7.8, 5.2,
      4.1, 3.4, 2.8, 2.2, 1.6,
    ],
  },
  roiDefaults: {
    monthlyLeads: 220,
    missedPct: 28,
    // Half of the late ones are gone before anyone reaches them, and we assume a faster
    // reply keeps one in four of those. There is no study behind that. It is the low case.
    recoveryPct: 13,
    // One in five is worth signing, and 72% of those sign.
    closePct: 14,
    avgTicket: 12000,
    // Margin before owner pay.
    marginPct: 38,
    planMonthly: 797,
  },
  pricing: {
    plans: [
      {
        id: "after-hours",
        name: "After hours",
        monthly: 397,
        setup: 0,
        bestFor: "A firm with good daytime intake and nobody on the phone at night",
        features: [
          "Texts back every call and form from 6 PM to 8 AM and all weekend",
          "Collects the facts in English or Spanish, never advice",
          "Pages your on-call attorney for a death, a hospital stay or a truck",
          "Up to 100 new leads a month",
        ],
      },
      {
        id: "full-intake",
        name: "Full intake",
        monthly: 797,
        setup: 500,
        bestFor: "Two to four intake people who are often tied up on a sign-up",
        recommended: true,
        features: [
          "Everything in After hours",
          "Does the same all day, when intake is tied up",
          "Offers a live attorney first, then a consult within hours",
          "Stops at once when somebody already has a lawyer",
          "Follows up on fee agreements nobody has signed",
          "Up to 300 new leads a month",
        ],
      },
      {
        id: "offices",
        name: "Several offices",
        monthly: 1497,
        setup: 1000,
        bestFor: "Two or more offices that share an intake team",
        features: [
          "Everything in Full intake",
          "A number, calendar and wording for each office",
          "Monthly list of every turn-down and why",
          "Up to 900 new leads a month",
        ],
      },
    ],
    terms:
      "Flat fee, month to month. Never a share of a case. Cancel any time and keep your number, your contacts and every conversation. Your ethics counsel approves the wording before it goes live.",
  },
  scripts,
};
