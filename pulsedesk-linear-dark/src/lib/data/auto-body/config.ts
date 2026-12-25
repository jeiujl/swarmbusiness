import type { VerticalConfig } from "@/lib/types";
import { scripts } from "./scripts";

/**
 * 16 people, two insurer programs, about 60 repair orders a month. One job in four is
 * self-pay and those are small, so the blended ticket is well under an insurance job.
 */
export const config: VerticalConfig = {
  id: "auto-body",
  label: "Auto body",
  shortLabel: "Auto body",
  icon: "car",
  business: {
    name: "Whetstone Collision Center",
    city: "Columbus",
    state: "OH",
    phone: "(614) 555-0100",
    ownerName: "Greg Novak",
    ownerRole: "Owner",
    agentName: "Casey",
    hoursLabel: "Mon to Fri 8 AM to 5 PM",
    openHour: 8,
    closeHour: 17,
    serviceArea: "Columbus and Franklin County",
    license: "Ohio Reg. No. 000000 (sample)",
  },
  lexicon: {
    customer: "customer",
    customerPlural: "customers",
    booking: "estimate visit",
    bookingPlural: "estimate visits",
    win: "repair",
    winPlural: "repairs",
    valueLabel: "Repair estimate",
    quote: "written estimate",
    quotePlural: "written estimates",
  },
  stageLabels: {
    new: "New opportunity",
    qualified: "Claim & photos in",
    booked: "Estimate scheduled",
    quoted: "Estimate sent",
    won: "Repair scheduled",
    lost: "Lost job",
  },
  services: [
    { id: "collision", name: "Collision repair, drivable", low: 2000, high: 7500, unit: "per repair", durationMin: 30, popular: true },
    { id: "structural", name: "Structural repair, towed in", low: 8000, high: 18000, unit: "per repair", durationMin: 60 },
    { id: "deer", name: "Deer strike", low: 3500, high: 9000, unit: "per repair", durationMin: 30, popular: true },
    { id: "bumper-repair", name: "Bumper repair and refinish", low: 400, high: 900, unit: "per bumper", durationMin: 30, popular: true },
    { id: "bumper-replace", name: "Bumper replacement and refinish", low: 900, high: 2400, unit: "per bumper", durationMin: 30 },
    { id: "panel", name: "Door, fender or quarter panel", low: 700, high: 1800, unit: "per panel", durationMin: 30 },
    { id: "pdr", name: "Door ding, paintless", low: 95, high: 250, unit: "first dent", durationMin: 30 },
    { id: "hail", name: "Hail, paintless", low: 1500, high: 7000, unit: "per vehicle", durationMin: 30 },
    { id: "calibration", name: "Camera and radar calibration", low: 250, high: 600, unit: "per system", durationMin: 60 },
    { id: "teardown", name: "Teardown and repair plan", low: 145, high: 360, unit: "credited if we repair it", durationMin: 60 },
  ],
  team: [
    { id: "greg", name: "Greg Novak", role: "Owner" },
    { id: "tasha", name: "Tasha Merritt", role: "Front desk" },
    { id: "matt", name: "Matt Kreider", role: "Lead estimator" },
    { id: "luis", name: "Luis Camacho", role: "Production manager" },
  ],
  benchmarks: {
    // A quarter self-pay at about $1,940, the rest insurance at about $4,820.
    avgTicket: 4100,
    monthlyLeads: 135,
    // Mostly evenings and weekends, plus five or six calls that ring out at the counter.
    missedPct: 22,
    // Of the ones with a claim or photos on file.
    closePct: 62,
    beforeResponseMin: [
      3, 6, 9, 14, 22, 31, 47, 75, 130, 240, 410, 620, 680, 720, 810, 930, 2280, 3540,
    ],
    // Counter rush at opening, lunch and pickup time, and deer after dark.
    leadsByHour: [
      0.6, 0.4, 0.3, 0.3, 0.6, 1.4, 2.6, 4.8, 10.4, 9.2, 8, 9, 9.4, 7.2, 6.4, 6.8, 8.4, 6, 4.6, 3.9,
      3.2, 2.6, 1.8, 1,
    ],
  },
  roiDefaults: {
    monthlyLeads: 135,
    missedPct: 22,
    // One in five of the late ones was really lost. A guess, and the low end of the range.
    recoveryPct: 20,
    // 72% are work we do, and 62% of those become repair orders.
    closePct: 45,
    avgTicket: 4100,
    marginPct: 42,
    planMonthly: 397,
  },
  pricing: {
    plans: [
      {
        id: "after-five",
        name: "After five",
        monthly: 197,
        setup: 0,
        bestFor: "A shop with a strong front desk and nobody on the phone at night",
        features: [
          "Texts back every call and form from 5 PM to 8 AM and all weekend",
          "Gets the car, the photos and the claim number",
          "Tells people not to drive a car that isn't safe",
          "Up to 60 new cars a month",
        ],
      },
      {
        id: "front-desk",
        name: "Front desk",
        monthly: 397,
        setup: 300,
        bestFor: "One location with one or two estimators",
        recommended: true,
        features: [
          "Everything in After five",
          "Does the same all day, when the counter is busy",
          "Books 30-minute estimates and tow-ins on your calendar",
          "Follows up on estimates nobody has approved",
          "Sends status questions and unhappy customers to a person",
          "Up to 200 new cars a month",
        ],
      },
      {
        id: "several-shops",
        name: "Several shops",
        monthly: 897,
        setup: 500,
        bestFor: "Two or more shops, or one with fleet accounts",
        features: [
          "Everything in Front desk",
          "A number and a calendar for each shop",
          "Sends the car to the shop with the first opening",
          "Up to 600 new cars a month",
        ],
      },
    ],
    terms:
      "Month to month. Cancel any time and keep your number, your contacts and every conversation. Insurer assignments don't count toward your limit.",
  },
  scripts,
};
