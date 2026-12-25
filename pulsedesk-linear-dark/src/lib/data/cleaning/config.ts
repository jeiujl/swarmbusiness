import type { VerticalConfig } from "@/lib/types";
import { scripts } from "./scripts";

/**
 * 20 cleaners, 40 buildings, about $850,000 a year. Inquiries are few and each one is
 * worth a lot, because a signed building pays every month. Values count twelve months.
 */
export const config: VerticalConfig = {
  id: "cleaning",
  label: "Commercial cleaning",
  shortLabel: "Cleaning",
  icon: "spray",
  business: {
    name: "Briar Creek Building Services",
    city: "Charlotte",
    state: "NC",
    phone: "(704) 555-0100",
    ownerName: "Renee Abernathy",
    ownerRole: "Owner",
    agentName: "Quinn",
    hoursLabel: "Office open Mon to Fri 8 AM to 5 PM",
    openHour: 8,
    closeHour: 17,
    serviceArea: "Charlotte, the counties around it, and York County, SC",
  },
  lexicon: {
    customer: "client",
    customerPlural: "clients",
    booking: "walkthrough",
    bookingPlural: "walkthroughs",
    win: "contract",
    winPlural: "contracts",
    valueLabel: "First-year value",
    quote: "proposal",
    quotePlural: "proposals",
  },
  stageLabels: {
    new: "New inquiry",
    qualified: "Qualified",
    booked: "Walkthrough set",
    quoted: "Proposal out",
    won: "Signed",
    lost: "Lost",
  },
  services: [
    { id: "office", name: "Office cleaning", low: 350, high: 4000, unit: "per month", durationMin: 30, popular: true },
    { id: "medical", name: "Medical or dental office", low: 600, high: 2500, unit: "per month", durationMin: 30, popular: true },
    { id: "community", name: "Childcare, school or church", low: 600, high: 3000, unit: "per month", durationMin: 45 },
    { id: "industrial", name: "Warehouse offices and restrooms", low: 1200, high: 3500, unit: "per month", durationMin: 45 },
    { id: "porter", name: "Day porter, 4 hours", low: 2000, high: 3500, unit: "per month", durationMin: 30 },
    { id: "windows", name: "Storefront windows", low: 65, high: 300, unit: "per visit", durationMin: 15 },
    { id: "floors", name: "Strip and refinish, VCT", low: 400, high: 3000, unit: "per job", durationMin: 30, popular: true },
    { id: "carpet", name: "Carpet extraction", low: 250, high: 1500, unit: "per job", durationMin: 30 },
    { id: "construction", name: "Post-construction clean", low: 1500, high: 6800, unit: "per job", durationMin: 60 },
    { id: "deep-clean", name: "Deep clean or move-out", low: 450, high: 1500, unit: "per job", durationMin: 30 },
  ],
  team: [
    { id: "renee", name: "Renee Abernathy", role: "Owner" },
    { id: "marisol", name: "Marisol Fuentes", role: "Estimator" },
    { id: "darnell", name: "Darnell Whisnant", role: "Operations manager" },
    { id: "tony", name: "Tony Overcash", role: "Night supervisor" },
  ],
  benchmarks: {
    // Half the wins are monthly contracts near $18,000 a year, half are jobs near $1,200.
    avgTicket: 9600,
    // Sales inquiries only. Another 22 contacts a month are job seekers, vendors and clients.
    monthlyLeads: 24,
    // Fixing last night at 7 AM, walking buildings at 11, starting crews at 5.
    missedPct: 35,
    closePct: 19,
    beforeResponseMin: [
      4, 8, 11, 18, 26, 45, 70, 95, 130, 190, 260, 340, 900, 1080, 1260, 1500, 2900, 4300,
    ],
    // Buyers write from their desks. Monday mornings are heaviest.
    leadsByHour: [
      0.2, 0.1, 0.1, 0.1, 0.2, 0.6, 2.2, 4.2, 9.4, 11.6, 11.2, 9.4, 5.2, 8.8, 9.6, 8.6, 6.4, 3.6, 2.4,
      2.2, 1.8, 1.2, 0.6, 0.3,
    ],
  },
  roiDefaults: {
    monthlyLeads: 24,
    missedPct: 35,
    recoveryPct: 50,
    // 13 in 24 are buildings we clean, and 19% of those sign.
    closePct: 10,
    avgTicket: 9600,
    marginPct: 33,
    planMonthly: 297,
  },
  pricing: {
    plans: [
      {
        id: "after-five",
        name: "After five",
        monthly: 147,
        setup: 0,
        bestFor: "Somebody answers all day, and nobody does once the crews go out",
        features: [
          "Texts back every call and form from 5 PM to 8 AM and all weekend",
          "Sorts new buildings from current clients and people looking for work",
          "Sends job seekers your application",
          "Up to 50 new inquiries a month",
        ],
      },
      {
        id: "front-office",
        name: "Front office",
        monthly: 297,
        setup: 300,
        bestFor: "One estimator who spends the day walking buildings",
        recommended: true,
        features: [
          "Everything in After five",
          "Does the same all day, when everyone is out in buildings",
          "Gets the size, the nights and who cleans it now",
          "Books walkthroughs on your estimator's calendar",
          "Follows up on proposals nobody has answered",
          "Rings a person for complaints, lockouts and theft",
          "Up to 150 new inquiries a month",
        ],
      },
      {
        id: "several-branches",
        name: "Several branches",
        monthly: 697,
        setup: 500,
        bestFor: "Two or more branches, or more than one estimator",
        features: [
          "Everything in Front office",
          "A number and a calendar for each branch",
          "Sends the building to the right estimator by area",
          "Up to 500 new inquiries a month",
        ],
      },
    ],
    terms:
      "Month to month. Cancel any time and keep your number, your contacts and every conversation. Job seekers and vendors don't count toward your limit.",
  },
  scripts,
};
