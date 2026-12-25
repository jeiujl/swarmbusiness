import type { VerticalConfig } from "@/lib/types";
import { scripts } from "./scripts";

/** One location, 14 people, injectables first. Closed Sunday and Monday. */
export const config: VerticalConfig = {
  id: "medspa",
  label: "MedSpa",
  shortLabel: "MedSpa",
  icon: "syringe",
  business: {
    name: "Hayden Row Aesthetics",
    city: "Scottsdale",
    state: "AZ",
    phone: "(480) 555-0142",
    ownerName: "Kristen Vandermeer",
    ownerRole: "Owner, nurse practitioner",
    agentName: "Ivy",
    hoursLabel: "Tue to Fri 9 AM to 6 PM, Sat 9 AM to 4 PM",
    openHour: 9,
    closeHour: 18,
    serviceArea: "Scottsdale, Paradise Valley, Arcadia and north Phoenix",
  },
  lexicon: {
    customer: "patient",
    customerPlural: "patients",
    booking: "consult",
    bookingPlural: "consults",
    win: "new patient",
    winPlural: "new patients",
    valueLabel: "Plan value",
    quote: "treatment plan",
    quotePlural: "treatment plans",
  },
  stageLabels: {
    new: "New inquiry",
    qualified: "Qualified",
    booked: "Consult booked",
    quoted: "Plan presented",
    won: "Treated",
    lost: "Not a fit",
  },
  services: [
    { id: "botox", name: "Botox", low: 12, high: 15, unit: "per unit", durationMin: 45, popular: true },
    { id: "dysport", name: "Dysport", low: 4, high: 5, unit: "per unit", durationMin: 45 },
    { id: "lip-filler", name: "Lip filler", low: 650, high: 850, unit: "per syringe", durationMin: 60, popular: true },
    { id: "cheek-filler", name: "Cheek filler", low: 800, high: 950, unit: "per syringe", durationMin: 60 },
    { id: "sculptra", name: "Sculptra", low: 850, high: 1000, unit: "per vial", durationMin: 60 },
    { id: "morpheus8", name: "Morpheus8, face and neck", low: 1000, high: 2000, unit: "per session", durationMin: 30 },
    { id: "skinpen", name: "SkinPen microneedling", low: 250, high: 400, unit: "per session", durationMin: 75 },
    { id: "hydrafacial", name: "HydraFacial", low: 150, high: 300, unit: "per visit", durationMin: 60 },
    { id: "bbl", name: "BBL photofacial", low: 250, high: 550, unit: "per session", durationMin: 45 },
    { id: "laser-hair", name: "Laser hair removal", low: 60, high: 400, unit: "per area", durationMin: 45, popular: true },
  ],
  team: [
    { id: "kristen", name: "Kristen Vandermeer", role: "Owner, nurse practitioner" },
    { id: "bianca", name: "Bianca Rosales", role: "Nurse injector" },
    { id: "megan", name: "Megan Tran", role: "Aesthetician and laser tech" },
    { id: "jordan", name: "Jordan Pike", role: "Patient coordinator" },
  ],
  benchmarks: {
    // Per visit. A card on the board can carry a whole plan, which is several visits.
    avgTicket: 450,
    monthlyLeads: 240,
    missedPct: 32,
    closePct: 35,
    // The two longest are a Sunday evening and a Saturday night, answered on Tuesday morning.
    beforeResponseMin: [
      6, 14, 22, 37, 52, 75, 110, 165, 215, 290, 410, 640, 870, 1010, 2280, 3620,
    ],
    leadsByHour: [2, 1, 1, 0, 0, 1, 2, 4, 7, 12, 14, 12, 11, 9, 8, 9, 10, 9, 7, 8, 9, 9, 6, 4],
  },
  roiDefaults: {
    monthlyLeads: 240,
    missedPct: 32,
    // A planning assumption. Nobody publishes a figure for this trade.
    recoveryPct: 35,
    // Half of them book, 80% of those show up and 65% of those pay.
    closePct: 26,
    avgTicket: 450,
    marginPct: 58,
    planMonthly: 397,
  },
  pricing: {
    plans: [
      {
        id: "answer",
        name: "Answer",
        monthly: 197,
        setup: 0,
        bestFor: "A solo injector or a small suite without a front desk",
        features: [
          "Texts back every missed call, form and Instagram lead",
          "Gives your price ranges and says who does the treatment",
          "Sends anything medical to your on-call nurse",
          "Up to 100 inquiries a month",
        ],
      },
      {
        id: "front-desk",
        name: "Front desk",
        monthly: 397,
        setup: 300,
        bestFor: "One location with a coordinator who is always checking somebody out",
        recommended: true,
        features: [
          "Everything in Answer",
          "Books the right provider for the treatment, with a card on file",
          "Follows up on missed consults and open treatment plans",
          "Reminds regulars when their next visit is due",
          "Up to 400 inquiries a month",
        ],
      },
      {
        id: "locations",
        name: "Several locations",
        monthly: 797,
        setup: 500,
        bestFor: "Two or more clinics that share one phone team",
        features: [
          "Everything in Front desk",
          "A number, price list and calendar for each clinic",
          "Sends people to the clinic with the soonest opening",
          "Up to 1,500 inquiries a month",
        ],
      },
    ],
    terms:
      "Month to month. Cancel any time and keep your number, your contacts and every conversation. Texts are included up to the plan's inquiry count.",
  },
  scripts,
};
