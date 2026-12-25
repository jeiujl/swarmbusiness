import type { VerticalConfig } from "@/lib/types";
import { scripts } from "./scripts";

/** 18 people in-house, roof crews subcontracted, an average month with no big storm. */
export const config: VerticalConfig = {
  id: "roofing",
  label: "Roofing & HVAC",
  shortLabel: "Roofing",
  icon: "roof",
  business: {
    name: "Tenmile Creek Roofing & Air",
    city: "Dallas",
    state: "TX",
    phone: "(214) 555-0142",
    ownerName: "Clay Renfro",
    ownerRole: "Owner",
    agentName: "Riley",
    hoursLabel: "Mon to Fri, 8 AM to 5 PM",
    openHour: 8,
    closeHour: 17,
    serviceArea: "Dallas-Fort Worth, from Rockwall to Keller",
    license: "TACLA000000C (demo)",
  },
  lexicon: {
    customer: "homeowner",
    customerPlural: "homeowners",
    booking: "visit",
    bookingPlural: "visits",
    win: "job",
    winPlural: "jobs",
    valueLabel: "Job value",
    quote: "estimate",
    quotePlural: "estimates",
  },
  stageLabels: {
    new: "New lead",
    qualified: "Qualified",
    booked: "Appt set",
    quoted: "Estimate sent",
    won: "Sold",
    lost: "Lost",
  },
  services: [
    { id: "service-call", name: "No heat or no cool", low: 89, high: 180, unit: "per visit", durationMin: 90, popular: true },
    { id: "hvac-repair", name: "Heating or AC repair", low: 150, high: 450, unit: "per repair", durationMin: 90 },
    { id: "tune-up", name: "Tune-up plan", low: 150, high: 300, unit: "per system a year", durationMin: 90 },
    { id: "changeout", name: "New heating and air system", low: 9200, high: 18500, unit: "per system", durationMin: 90 },
    { id: "inspection", name: "Roof and hail inspection", low: 0, high: 0, unit: "per visit", durationMin: 60, popular: true },
    { id: "roof-repair", name: "Roof leak or repair", low: 200, high: 1400, unit: "per repair", durationMin: 60 },
    { id: "tarp", name: "Emergency tarp", low: 300, high: 1500, unit: "per visit", durationMin: 120 },
    { id: "re-roof", name: "New roof, architectural shingle", low: 475, high: 750, unit: "per square", durationMin: 60, popular: true },
    { id: "class-4", name: "New roof, Class 4 shingle", low: 600, high: 900, unit: "per square", durationMin: 60 },
    { id: "gutters", name: "Seamless gutters", low: 8, high: 16, unit: "per foot", durationMin: 60 },
  ],
  team: [
    { id: "clay", name: "Clay Renfro", role: "Owner" },
    { id: "marisol", name: "Marisol Treviño", role: "Office manager" },
    { id: "deshawn", name: "DeShawn Pruitt", role: "Roofing estimator" },
    { id: "kyle", name: "Kyle Vandever", role: "HVAC service manager" },
  ],
  benchmarks: {
    // Replacements near $15,000 and service calls near $390, blended.
    avgTicket: 3100,
    monthlyLeads: 320,
    missedPct: 27,
    closePct: 61,
    // 86% of roofers answer a new lead within 12 hours; the best-reviewed ones inside 30 minutes.
    beforeResponseMin: [
      6, 14, 22, 35, 48, 70, 95, 120, 155, 185, 230, 290, 360, 440, 530, 640, 700, 850, 1140, 1620,
    ],
    leadsByHour: [
      0.2, 0.1, 0.1, 0.1, 0.2, 0.6, 1.5, 4.2, 10.2, 10.8, 9.8, 9.1, 8.3, 8.1, 8.4, 8.2, 7.4, 5.1,
      3.1, 2.2, 1.4, 0.8, 0.4, 0.2,
    ],
  },
  roiDefaults: {
    monthlyLeads: 320,
    missedPct: 27,
    // Your own callbacks already save half of the missed ones. A text wins back about 3 in 10 of the rest.
    recoveryPct: 15,
    closePct: 48,
    avgTicket: 3100,
    marginPct: 35,
    planMonthly: 497,
  },
  pricing: {
    plans: [
      {
        id: "answer",
        name: "Answer",
        monthly: 297,
        setup: 0,
        bestFor: "One or two trucks, where the phone is the only problem",
        features: [
          "Texts back every missed call and web form",
          "Asks your questions, in English or Spanish",
          "Sends leaks, no-heat and gas calls to your on-call phone",
          "Up to 150 leads a month",
        ],
      },
      {
        id: "front-desk",
        name: "Front desk",
        monthly: 497,
        setup: 500,
        bestFor: "An office manager and two or three people running visits",
        recommended: true,
        features: [
          "Everything in Answer",
          "Books two-hour windows on your calendar",
          "Follows up on open estimates until you get a yes or a no",
          "Monthly report of what it answered and booked",
          "Up to 400 leads a month",
        ],
      },
      {
        id: "storm",
        name: "Storm season",
        monthly: 897,
        setup: 500,
        bestFor: "More than one office, or hail weeks when every line is lit",
        features: [
          "Everything in Front desk",
          "Sorts who is leaking tonight from who can wait",
          "Hail checks for past customers, by ZIP code",
          "A number and calendar for each office",
          "Up to 1,500 leads a month",
        ],
      },
    ],
    terms:
      "Month to month. Cancel any time and keep your number, your contacts and every conversation. Texts are included up to the plan's lead count.",
  },
  scripts,
};
