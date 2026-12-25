/*
 * STUB. Just enough shape for the other workstreams to run against.
 * Agent 2 replaces this with one real file per industry and deletes it.
 */
import {
  STAGE_KEYS,
  type Lead,
  type LeadSource,
  type StageKey,
  type TimelineEvent,
  type VerticalConfig,
  type VerticalIcon,
  type VerticalId,
  type Workspace,
} from "@/lib/types";

const MIN = 60_000;

function makeVertical(
  id: VerticalId,
  label: string,
  shortLabel: string,
  icon: VerticalIcon,
  businessName: string,
  city: string,
  state: string,
  avgTicket: number,
  customer: string,
  booking: string,
): VerticalConfig {
  return {
    id,
    label,
    shortLabel,
    icon,
    business: {
      name: businessName,
      city,
      state,
      phone: "(214) 555-0100",
      ownerName: "Stub Owner",
      ownerRole: "Owner",
      agentName: "Riley",
      hoursLabel: "Mon to Fri, 8 AM to 6 PM",
      openHour: 8,
      closeHour: 18,
      serviceArea: `${city} metro`,
    },
    lexicon: {
      customer,
      customerPlural: `${customer}s`,
      booking,
      bookingPlural: `${booking}s`,
      win: "job",
      winPlural: "jobs",
      valueLabel: "Job value",
      quote: "estimate",
      quotePlural: "estimates",
    },
    stageLabels: {
      new: "New",
      qualified: "Qualified",
      booked: "Booked",
      quoted: "Quoted",
      won: "Won",
      lost: "Lost",
    },
    services: [
      { id: "a", name: "Stub service A", low: avgTicket * 0.6, high: avgTicket * 1.6, unit: "per job", durationMin: 60, popular: true },
      { id: "b", name: "Stub service B", low: avgTicket * 0.1, high: avgTicket * 0.3, unit: "per visit", durationMin: 45 },
    ],
    team: [
      { id: "t1", name: "Marcus Bell", role: "Estimator" },
      { id: "t2", name: "Priya Nair", role: "Office manager" },
    ],
    benchmarks: {
      avgTicket,
      monthlyLeads: 120,
      missedPct: 31,
      closePct: 28,
      leadsByHour: [1, 0, 0, 0, 1, 2, 4, 7, 10, 11, 10, 9, 7, 8, 9, 9, 8, 7, 6, 5, 4, 3, 2, 1],
      beforeResponseMin: [4, 12, 26, 41, 58, 75, 96, 130, 180, 240, 310, 420, 600, 900, 1300, 1900],
    },
    roiDefaults: { monthlyLeads: 120, missedPct: 31, recoveryPct: 40, closePct: 28, avgTicket, marginPct: 35, planMonthly: 497 },
    pricing: {
      plans: [
        { id: "start", name: "Starter", monthly: 297, setup: 0, bestFor: "Stub plan", features: ["Stub feature"] },
        { id: "team", name: "Team", monthly: 497, setup: 500, bestFor: "Stub plan", features: ["Stub feature"], recommended: true },
        { id: "multi", name: "Multi-site", monthly: 997, setup: 1000, bestFor: "Stub plan", features: ["Stub feature"] },
      ],
      terms: "Stub terms.",
    },
    scripts: {
      pitch: (["hook", "proof", "board", "money", "ask"] as const).map((key) => ({
        key,
        title: `Stub ${key}`,
        say: [`Stub line one for ${key} at {business}.`, "Stub line two."],
        cue: "Stub cue",
      })),
      gatekeeper: "Stub gatekeeper line.",
      voicemail: "Stub voicemail line.",
      objections: [{ id: "o1", says: "Stub objection", reply: "Stub reply", ask: "Stub question?" }],
      ai: {
        missedCall: "Hi, this is {agent} at {business}. Sorry we missed you. What can we help with?",
        webLead: "Hi {first}, {agent} at {business} here. Got your request.",
        afterHours: "We are closed right now, but I can still book you in.",
        questions: [{ ask: "Stub question?", why: "Stub reason" }],
        booking: "You are booked for {slot}.",
        handoff: "Let me get {owner} on this.",
        neverDoes: ["Stub rule"],
      },
    },
  };
}

export const STUB_VERTICALS: Record<VerticalId, VerticalConfig> = {
  roofing: makeVertical("roofing", "Roofing & HVAC", "Roofing", "roof", "Stub Roofing", "Plano", "TX", 14000, "homeowner", "inspection"),
  medspa: makeVertical("medspa", "MedSpa", "MedSpa", "syringe", "Stub MedSpa", "Scottsdale", "AZ", 900, "patient", "consult"),
  "injury-law": makeVertical("injury-law", "Personal Injury Law", "Injury law", "scale", "Stub Law", "Tampa", "FL", 16000, "client", "case review"),
  "auto-body": makeVertical("auto-body", "Auto-Body", "Auto-body", "car", "Stub Collision", "Columbus", "OH", 4200, "customer", "estimate"),
  cleaning: makeVertical("cleaning", "Commercial Cleaning", "Cleaning", "spray", "Stub Cleaning", "Charlotte", "NC", 28000, "client", "walkthrough"),
};

const NAMES = ["Dana Whitlock", "Luis Ortega", "Keisha Monroe", "Tom Brandt", "Anh Pham", "Grace Okafor", "Walt Jensen", "Nadia Rahimi", "Curtis Boone", "Elena Petrova"];
const STAGES: StageKey[] = ["new", "new", "qualified", "qualified", "booked", "booked", "quoted", "quoted", "won", "lost"];
const SOURCES: LeadSource[] = ["missed_call", "web_form", "google_ads", "missed_call", "facebook", "referral", "web_form", "chat", "missed_call", "web_form"];

export function buildStubWorkspace(vertical: VerticalConfig, now: number): Workspace {
  const leads: Record<string, Lead> = {};
  const events: Record<string, TimelineEvent[]> = {};
  const board = Object.fromEntries(STAGE_KEYS.map((stage) => [stage, [] as string[]])) as Workspace["board"];
  const appointments: Workspace["appointments"] = [];

  NAMES.forEach((name, i) => {
    const id = `${vertical.id}_${name.toLowerCase().replace(/\s+/g, "-")}`;
    const createdAt = now - (4 + i * i * 37) * MIN;
    const answered = i !== 1;
    leads[id] = {
      id,
      verticalId: vertical.id,
      kind: "lead",
      name,
      phone: `(214) 555-01${String(10 + i)}`,
      email: `${name.split(" ")[0].toLowerCase()}•••@gmail.com`,
      textConsent: "called_us",
      language: "en",
      city: vertical.business.city,
      serviceId: i % 2 ? "b" : "a",
      need: "Stub one-line description of what they need",
      source: SOURCES[i],
      stage: STAGES[i],
      value: Math.round(vertical.benchmarks.avgTicket * (0.5 + i * 0.12)),
      urgency: i % 3 === 0 ? "now" : "this_week",
      createdAt,
      lastActivityAt: createdAt + 5 * MIN,
      firstResponseMs: answered ? 3100 + i * 170 : null,
      answeredBy: answered ? "ai" : null,
      afterHours: i % 3 === 0,
      aiPaused: false,
      needsHuman: i === 2 ? "Asked to speak with the owner" : undefined,
      score: 60 + i * 3,
      summary: "Stub summary of the conversation so far.",
      qualification: [
        { label: "Decision maker", value: "Yes", ok: true },
        { label: "Timeline", value: "This week", ok: true },
      ],
      assigneeId: i % 2 ? "t1" : "t2",
      tags: [],
      unread: i < 2 ? 1 : 0,
    };
    events[id] = [
      { id: `${id}-e1`, at: createdAt, kind: "call", direction: "in", outcome: "missed" },
      { id: `${id}-e2`, at: createdAt + 3200, kind: "message", channel: "sms", direction: "out", author: "ai", body: vertical.scripts.ai.missedCall },
      { id: `${id}-e3`, at: createdAt + 2 * MIN, kind: "message", channel: "sms", direction: "in", author: "customer", body: "Stub reply from the customer, can someone come out this week?" },
    ];
    board[STAGES[i]].push(id);
    if (STAGES[i] === "booked") {
      const start = new Date(now + (i - 3) * 24 * 60 * MIN);
      start.setHours(9 + i, 0, 0, 0);
      appointments.push({ id: `${id}-apt`, leadId: id, title: `Stub ${vertical.lexicon.booking}`, customer: name, assigneeId: "t1", startAt: start.getTime(), durationMin: 60, location: vertical.business.city, status: "confirmed", bookedBy: "ai" });
    }
  });

  return {
    leads,
    board,
    events,
    appointments,
    quotes: [],
    sequences: [
      {
        id: "seq-quote",
        name: "Quote follow-up",
        trigger: "Quote sent, no reply for 24 hours",
        goal: "Get a yes or a no",
        active: true,
        stats: { enrolled: 84, replied: 41, booked: 19, revenue: vertical.benchmarks.avgTicket * 12 },
        steps: [
          { id: "s1", channel: "sms", offsetMin: 1440, body: "Hi {first}, any questions on the quote from {business}?" },
          { id: "s2", channel: "email", offsetMin: 4320, subject: "Your quote", body: "Stub email body for {first}." },
          { id: "s3", channel: "call_task", offsetMin: 10080, body: "Call {first} and ask what is holding things up." },
        ],
      },
    ],
    roi: { ...vertical.roiDefaults },
  };
}
