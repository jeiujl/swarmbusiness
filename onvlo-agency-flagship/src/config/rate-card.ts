/**
 * The rate card. Every price on the site reads from this file: the hero statement, the
 * demos, the rate table, the calculator and the note attached to a booking.
 *
 * Change a price here and it changes everywhere.
 */
export type DeskId = "leads" | "documents" | "onboarding" | "prospecting";

export interface Desk {
  id: DeskId;
  name: string;
  unit: { one: string; many: string };
  /** What lands on the desk. */
  takes: string;
  /** The definition of done. A job is only billed once this is true and you accept it. */
  finishedMeans: string;
  /** US dollars for one finished job. */
  pricePerJob: number;
  /** Where the calculator starts. All of these can be changed by the visitor. */
  startingPoint: {
    jobsPerMonth: number;
    minutesByHand: number;
    annualSalary: number;
    /** Minutes your own team spends approving one job. */
    approvalMinutes: number;
  };
}

export const RETAINER = { min: 5_000, max: 25_000 } as const;

export const desks: Record<DeskId, Desk> = {
  leads: {
    id: "leads",
    name: "Lead desk",
    unit: { one: "lead", many: "leads" },
    takes: "Web forms, calls, texts and emails from people who might buy",
    finishedMeans: "Answered, checked against your rules, then booked or declined",
    pricePerJob: 9,
    startingPoint: {
      jobsPerMonth: 650,
      minutesByHand: 18,
      annualSalary: 58_000,
      approvalMinutes: 0.5,
    },
  },
  documents: {
    id: "documents",
    name: "Document desk",
    unit: { one: "document", many: "documents" },
    takes: "Quote requests, purchase orders and supplier invoices, in any state",
    finishedMeans: "Read, matched, checked and entered, with doubtful lines settled by a person",
    pricePerJob: 9.5,
    startingPoint: {
      jobsPerMonth: 900,
      minutesByHand: 24,
      annualSalary: 54_000,
      approvalMinutes: 1,
    },
  },
  onboarding: {
    id: "onboarding",
    name: "Onboarding desk",
    unit: { one: "client file", many: "client files" },
    takes: "New clients and the documents they owe you",
    finishedMeans: "Every document requested, chased, received and checked off",
    pricePerJob: 48,
    startingPoint: {
      jobsPerMonth: 120,
      minutesByHand: 95,
      annualSalary: 60_000,
      approvalMinutes: 5,
    },
  },
  prospecting: {
    id: "prospecting",
    name: "Prospecting desk",
    unit: { one: "prospect", many: "prospects" },
    takes: "Public records and lists that hold your next customers",
    finishedMeans: "Company matched, right person found, introduction drafted for your approval",
    pricePerJob: 8.5,
    startingPoint: {
      jobsPerMonth: 700,
      minutesByHand: 22,
      annualSalary: 56_000,
      approvalMinutes: 1,
    },
  },
};

export const deskList: readonly Desk[] = [
  desks.leads,
  desks.documents,
  desks.onboarding,
  desks.prospecting,
];

export function isDeskId(value: unknown): value is DeskId {
  return typeof value === "string" && Object.hasOwn(desks, value);
}
