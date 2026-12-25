import { desks, type DeskId } from "@/config/rate-card";
import type { Channel, FlagCode, Job } from "@/lib/ledger/types";
import { seededDice, type Dice } from "../random";
import { jobPrefix, sampleClient } from "../sample-client";

/**
 * Six months of finished work for the sample client. Every job is made up, and always the
 * same way, so a link to a filtered statement shows everyone the same lines.
 */
export interface LedgerMonth {
  /** "2026-11" */
  id: string;
  /** "November 2026" */
  label: string;
}

interface MonthPlan extends LedgerMonth {
  /** Jobs finished on an ordinary working day, by desk. */
  perDay: Record<DeskId, number>;
  /** How often something needs a person. Falls as the system learns the client's work. */
  doubt: number;
  /** Seconds to settle one doubtful point. */
  settle: number;
}

const plans: readonly MonthPlan[] = [
  { id: "2026-06", label: "June 2026", perDay: { leads: 4, documents: 14, onboarding: 0.6, prospecting: 3 }, doubt: 0.62, settle: 128 },
  { id: "2026-07", label: "July 2026", perDay: { leads: 5, documents: 16, onboarding: 0.7, prospecting: 4 }, doubt: 0.51, settle: 112 },
  { id: "2026-08", label: "August 2026", perDay: { leads: 5, documents: 17, onboarding: 0.7, prospecting: 4 }, doubt: 0.43, settle: 98 },
  { id: "2026-09", label: "September 2026", perDay: { leads: 6, documents: 20, onboarding: 0.9, prospecting: 5 }, doubt: 0.36, settle: 90 },
  { id: "2026-10", label: "October 2026", perDay: { leads: 7, documents: 21, onboarding: 0.9, prospecting: 6 }, doubt: 0.31, settle: 82 },
  { id: "2026-11", label: "November 2026", perDay: { leads: 7, documents: 22, onboarding: 1, prospecting: 6 }, doubt: 0.26, settle: 74 },
];

/** Oldest first. */
export const ledgerMonths: readonly LedgerMonth[] = plans.map(({ id, label }) => ({ id, label }));

/** The month the sample statement opens on. */
export const latestMonth = plans[plans.length - 1].id;

const companies = [
  "Halden Build", "Frères Côté", "Ossington Interiors", "Marlow & Pike", "Kestrel Framing",
  "Baldwin Decks", "Third Line Homes", "Okafor Renovations", "Quarry Road Contracting",
  "Sandhu Brothers Drywall", "Leaside Millwork", "Portage Roofing", "Nguyen Carpentry",
  "Eastway General", "Birchmount Builders", "Adelaide Fit-Outs", "Rosedale Restoration",
  "Pinewood Custom Homes", "Castellano Concrete", "Hollis & Daughter", "Northgate Property Care",
];
const suppliers = [
  "Trillium Fasteners", "Great Lakes Gypsum", "Bruce Bay Lumber", "Canopy Roofing Supply",
  "Union Insulation", "Escarpment Steel",
];
const people = [
  "Dana Reyes", "Sam O’Neil", "Amrit Sandhu", "Chloé Côté", "Lewis Okafor", "Mai Nguyen",
  "Rosa Castellano", "Ben Hollis", "Tara Whitlock", "Yusuf Karim", "Ingrid Holm", "Marcus Bell",
];
const streets = [
  "Dundas St W", "Queensway", "Danforth Ave", "Dufferin St", "Lakeshore Rd E", "Weston Rd",
  "Kingston Rd", "Highway 7", "Matheson Blvd", "Wellington St W",
];

const doubts: Record<DeskId, readonly FlagCode[]> = {
  leads: ["budget-missing", "address-missing", "out-of-area", "contact-missing", "not-a-customer"],
  documents: [
    "product-unclear", "size-unclear", "quantity-unclear", "not-stocked", "price-above-list",
    "does-not-add-up", "duplicate", "no-order-number", "unreadable",
  ],
  onboarding: ["document-missing", "document-expired", "name-mismatch"],
  prospecting: ["contact-unsure", "record-changed", "already-a-client"],
};

type Written = Pick<Job, "job" | "outcome" | "company" | "person" | "channel" | "value">;

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD" });

const writers: Record<DeskId, (dice: Dice) => Written> = {
  leads: (dice) => {
    const channel: Channel = dice.pick(["web-form", "web-form", "phone", "text", "email"]);
    const about = dice.pick([
      "a trade account", "deck boards for a rental", "shingles for a garage", "drywall delivery",
      "a kitchen renovation", "bulk framing lumber", "same-day pickup", "commercial insulation",
    ]);
    const booked = dice.chance(0.6);
    return {
      channel,
      company: dice.chance(0.5) ? dice.pick(companies) : null,
      person: dice.pick(people),
      job: `Asked about ${about}`,
      outcome: booked
        ? `Answered and booked with the counter for ${dice.pick(["8:30", "10:30", "1:00", "3:30"])}.`
        : dice.pick(["Answered, sent the price list.", "Answered, follow-up set for next week.", "Declined, not something they stock."]),
      value: booked ? dice.between(6, 90) * 100 : null,
    };
  },
  documents: (dice) => {
    const value = dice.between(180, 9_400) + dice.between(0, 99) / 100;
    const kind = dice.next();
    if (kind < 0.5) {
      const lines = dice.between(3, 24);
      return {
        channel: dice.pick(["email", "email", "text", "upload"]),
        company: dice.pick(companies),
        person: dice.pick(people),
        job: `Quote request, ${lines} lines`,
        outcome: `Quoted at ${money(value)} from the price list.`,
        value,
      };
    }
    if (kind < 0.76) {
      return {
        channel: "email",
        company: dice.pick(companies),
        person: dice.pick(people),
        job: `Purchase order, ${dice.between(2, 18)} lines`,
        outcome: `Order entered, ${dice.pick(["ships tomorrow", "ready for pickup", "two lines on back order"])}.`,
        value,
      };
    }
    return {
      channel: dice.pick(["email", "upload"]),
      company: dice.pick(suppliers),
      person: null,
      job: "Supplier invoice",
      outcome: "Matched to the order and entered for payment.",
      value,
    };
  },
  onboarding: (dice) => {
    const count = dice.between(4, 9);
    return {
      channel: "email",
      company: dice.pick(companies),
      person: dice.pick(people),
      job: `Trade account file, ${count} documents`,
      outcome: `All ${count} collected after ${dice.pick(["one reminder", "two reminders", "three reminders"])}.`,
      value: null,
    };
  },
  prospecting: (dice) => ({
    channel: "public-record",
    company: dice.pick(companies),
    person: dice.pick(people),
    job: `Building permit, ${dice.between(12, 990)} ${dice.pick(streets)}`,
    outcome: "Contractor found, introduction approved and sent.",
    value: dice.between(4, 88) * 250_000,
  }),
};

function two(value: number): string {
  return String(value).padStart(2, "0");
}

function writeMonth(plan: MonthPlan, index: number): Job[] {
  const dice = seededDice(4_100 + index);
  const [year, month] = plan.id.split("-").map(Number);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Toronto leaves daylight time on the first Sunday of November.
  const offset = month === 11 ? "-05:00" : "-04:00";
  const jobs: Job[] = [];

  for (let day = 1; day <= days; day += 1) {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const quiet = weekday === 0 ? 0.08 : weekday === 6 ? 0.22 : 1;
    for (const desk of Object.keys(plan.perDay) as DeskId[]) {
      const expected = plan.perDay[desk] * quiet * (0.75 + dice.next() * 0.5);
      const count = Math.floor(expected) + (dice.chance(expected % 1) ? 1 : 0);
      for (let n = 0; n < count; n += 1) {
        const doubtful = dice.chance(plan.doubt);
        const flags = doubtful
          ? [...new Set([dice.pick(doubts[desk]), ...(dice.chance(0.2) ? [dice.pick(doubts[desk])] : [])])]
          : [];
        const reviewSeconds = Math.round(
          dice.between(4, 14) + flags.length * plan.settle * (0.55 + dice.next() * 0.9),
        );
        const hour = dice.between(6, 19);
        const minute = dice.between(0, 59);
        const received = `${plan.id}-${two(day)}T${two(hour)}:${two(minute)}:00${offset}`;
        const took = dice.between(1, desk === "onboarding" ? 40 : 18) * 60_000 + reviewSeconds * 1_000;
        const closed = new Date(Date.parse(received) + took);
        const local = new Date(closed.getTime() + (month === 11 ? -5 : -4) * 3_600_000);
        jobs.push({
          id: "",
          desk,
          status: dice.chance(0.022) ? "sent-back" : "accepted",
          receivedAt: received,
          closedAt: `${local.toISOString().slice(0, 19)}${offset}`,
          ...writers[desk](dice),
          flags,
          reviewSeconds,
          reviewer: doubtful ? dice.pick(sampleClient.reviewers) : null,
          price: desks[desk].pricePerJob,
        });
      }
    }
  }
  return jobs.sort((a, b) => Date.parse(a.receivedAt) - Date.parse(b.receivedAt));
}

let written: ReadonlyMap<string, readonly Job[]> | null = null;

function everything(): ReadonlyMap<string, readonly Job[]> {
  if (written === null) {
    const numbers: Record<DeskId, number> = { leads: 1_000, documents: 1_000, onboarding: 100, prospecting: 1_000 };
    written = new Map(
      plans.map((plan, index) => [
        plan.id,
        writeMonth(plan, index).map((job) => {
          numbers[job.desk] += 1;
          return { ...job, id: `${jobPrefix[job.desk]}-${numbers[job.desk]}` };
        }),
      ]),
    );
  }
  return written;
}

/** The finished jobs of one month, in the order they arrived. Empty for an unknown month. */
export function ledgerJobs(month: string): readonly Job[] {
  return everything().get(month) ?? [];
}
