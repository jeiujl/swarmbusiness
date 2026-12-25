import { describe, expect, it } from "vitest";
import type { Appointment, Lead, Quote, VerticalConfig } from "@/lib/types";
import {
  clauseWords,
  decodeQuery,
  EMPTY_QUERY,
  encodeQuery,
  fieldLabel,
  fieldOptions,
  isUnfiltered,
  type LeadQuery,
  queryContext,
  queryWords,
  runLeadQuery,
  withClause,
  withoutClause,
} from "./index";

/** A Tuesday, mid-afternoon local time. */
const NOW = new Date(2026, 11, 22, 15, 30).getTime();
const daysAgo = (days: number, hour = 12) => new Date(2026, 11, 22 - days, hour).getTime();

const trade = {
  lexicon: {
    customer: "homeowner",
    customerPlural: "homeowners",
    booking: "inspection",
    bookingPlural: "inspections",
    win: "job",
    winPlural: "jobs",
    valueLabel: "Job value",
    quote: "estimate",
    quotePlural: "estimates",
  },
  stageLabels: { new: "New lead", qualified: "Qualified", booked: "Appt set", quoted: "Estimate sent", won: "Sold", lost: "Lost" },
  services: [
    { id: "tarp", name: "Emergency tarp", low: 300, high: 1500, unit: "per visit", durationMin: 90 },
    { id: "reroof", name: "Full re-roof", low: 9000, high: 24000, unit: "per roof", durationMin: 60 },
  ],
  team: [{ id: "luis", name: "Luis Ortega", role: "Estimator" }],
} satisfies Pick<VerticalConfig, "lexicon" | "stageLabels" | "services" | "team">;

function lead(id: string, patch: Partial<Lead> = {}): Lead {
  return {
    id,
    verticalId: "roofing",
    kind: "lead",
    name: id,
    phone: "(469) 555-0100",
    email: "",
    textConsent: "called_us",
    language: "en",
    city: "Plano",
    serviceId: "reroof",
    need: "Wants a price on a new roof",
    source: "missed_call",
    stage: "new",
    value: 10_000,
    urgency: "this_week",
    createdAt: daysAgo(1),
    lastActivityAt: daysAgo(1),
    firstResponseMs: 3_200,
    answeredBy: "ai",
    afterHours: false,
    aiPaused: false,
    score: 60,
    summary: "",
    qualification: [],
    assigneeId: "luis",
    tags: [],
    unread: 0,
    ...patch,
  };
}

const LEADS = [
  lead("nunez", { name: "Marisol Núñez", phone: "(469) 555-0142", need: "Tarp needed, hole over the kitchen", serviceId: "tarp", value: 650, urgency: "now", createdAt: daysAgo(0, 9), lastActivityAt: daysAgo(0, 10), afterHours: true }),
  lead("whitlock", { name: "Dana Whitlock", stage: "quoted", source: "referral", value: 16_800, createdAt: daysAgo(9), lastActivityAt: daysAgo(6), tags: ["hail"], email: "dana.wh•••@gmail.com" }),
  lead("okafor", { name: "Ben Okafor", stage: "won", source: "google_ads", value: 13_400, createdAt: daysAgo(20), lastActivityAt: daysAgo(12), firstResponseMs: 45_000, tags: ["hail", "class 4"] }),
  lead("silent", { name: "Pat Ruiz", firstResponseMs: null, answeredBy: null, needsHuman: "Asked for the owner", createdAt: daysAgo(3), lastActivityAt: daysAgo(3), city: "Allen", assigneeId: "" }),
  lead("vendor", { kind: "other", name: "Gutter Guard Depot", need: "Selling gutter guards", value: 0, createdAt: daysAgo(2), lastActivityAt: daysAgo(2) }),
];

const quote = (leadId: string, status: Quote["status"]): Quote => ({ id: `q-${leadId}`, leadId, number: "EST-1", status, items: [], terms: "", createdAt: NOW, sentAt: null, viewedAt: null, decidedAt: null, validDays: 30 });
const visit = (leadId: string, startAt: number, status: Appointment["status"] = "confirmed"): Appointment => ({ id: `a-${leadId}-${startAt}`, leadId, title: "", customer: "", assigneeId: "luis", startAt, durationMin: 60, location: "", status, bookedBy: "ai" });

const context = queryContext(
  trade,
  {
    quotes: [quote("whitlock", "viewed"), quote("okafor", "accepted")],
    appointments: [
      visit("nunez", daysAgo(-3)),
      visit("nunez", daysAgo(-1)),
      visit("okafor", daysAgo(15), "done"),
      visit("silent", daysAgo(-2), "cancelled"),
    ],
  },
  NOW,
);

const query = (text: string) => {
  const { query: decoded, problems } = decodeQuery(new URLSearchParams(text));
  expect(problems).toEqual([]);
  return decoded;
};
const ids = (text: string) => runLeadQuery(LEADS, query(text), context).map(({ id }) => id);

describe("searching", () => {
  it("finds people by name without the accents", () => {
    expect(ids("q=nunez")).toEqual(["nunez"]);
  });
  it("needs every word, in any order and from any part of the record", () => {
    expect(ids("q=kitchen marisol")).toEqual(["nunez"]);
    expect(ids("q=kitchen dana")).toEqual([]);
  });
  it("finds a phone number however it is typed", () => {
    for (const typed of ["(469) 555-0142", "4695550142", "469.555.0142", "0142"]) {
      expect(ids(`q=${encodeURIComponent(typed)}`)).toEqual(["nunez"]);
    }
  });
  it("searches the names behind ids", () => {
    expect(ids("q=emergency")).toEqual(["nunez"]);
    expect(ids("q=ortega")).not.toContain("silent");
  });
  it("treats characters with a meaning elsewhere as plain text", () => {
    for (const typed of [".*", "(", "[a-z]", "\\", "%", "+"]) {
      expect(() => runLeadQuery(LEADS, { ...EMPTY_QUERY, search: typed }, context)).not.toThrow();
    }
    expect(ids("q=.*")).toEqual([]);
  });
});

describe("filtering", () => {
  it("combines clauses, all of them unless told otherwise", () => {
    expect(ids("tag=hail&stage=won")).toEqual(["okafor"]);
    expect(ids("needsPerson=yes&stage=won&match=any")).toEqual(["silent", "okafor"]);
  });
  it("excludes with a leading exclamation mark", () => {
    expect(ids("kind=lead&source=!missed_call")).toEqual(["whitlock", "okafor"]);
  });
  it("can ask for what is missing", () => {
    expect(ids("quote=none&kind=lead")).toEqual(["nunez", "silent"]);
    expect(ids("assignee=none")).toEqual(["silent"]);
    expect(ids("tag=!none")).toEqual(["whitlock", "okafor"]);
  });
  it("reads quotes and appointments, ignoring past and cancelled visits", () => {
    expect(ids("quote=sent,viewed")).toEqual(["whitlock"]);
    expect(ids("hasVisit=yes")).toEqual(["nunez"]);
  });
  it("includes both ends of a number range", () => {
    expect(ids("value=650..13400&kind=lead&sort=value")).toEqual(["nunez", "silent", "okafor"]);
    expect(ids("value=16800")).toEqual(["whitlock"]);
  });
  it("measures the first response in seconds and never counts silence as fast", () => {
    expect(ids("response=..60&stage=new&kind=lead")).toEqual(["nunez"]);
    expect(ids("answered=no")).toEqual(["silent"]);
  });
  it("works in whole days", () => {
    expect(ids("created=0d..0d")).toEqual(["nunez"]);
    expect(ids("created=0d")).toEqual(["nunez"]);
    expect(ids("created=3d..2d&sort=created")).toEqual(["silent", "vendor"]);
    expect(ids("activity=..5d&sort=activity")).toEqual(["okafor", "whitlock"]);
    expect(ids("created=2026-12-13..2026-12-13")).toEqual(["whitlock"]);
  });
  it("looks ahead for visits, by the next one", () => {
    expect(ids("visit=1d..%2B1d")).toEqual(["nunez"]);
    expect(ids("visit=%2B2d..")).toEqual([]);
  });
  it("uses the caller's idea of a day when given one", () => {
    // Midnight in a zone six hours behind this one falls six hours later.
    const west = queryContext(trade, { quotes: [], appointments: [] }, NOW, (at, offset) => {
      const shifted = new Date(at - 6 * 3_600_000);
      return new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate() + offset).getTime() + 6 * 3_600_000;
    });
    const early = lead("early", { createdAt: new Date(2026, 11, 22, 3).getTime() });
    expect(runLeadQuery([early], query("created=0d..0d"), context)).toHaveLength(1);
    expect(runLeadQuery([early], query("created=0d..0d"), west)).toHaveLength(0);
  });
});

describe("sorting", () => {
  it("puts the latest activity first by default", () => {
    expect(ids("")).toEqual(["nunez", "vendor", "silent", "whitlock", "okafor"]);
  });
  it("keeps people without a value last in both directions", () => {
    expect(ids("sort=response").at(-1)).toBe("silent");
    expect(ids("sort=-response").at(-1)).toBe("silent");
  });
  it("sorts stages in the order work moves through them", () => {
    expect(ids("sort=stage&kind=lead").slice(-2)).toEqual(["whitlock", "okafor"]);
  });
  it("does not change the list it was given", () => {
    const before = LEADS.map(({ id }) => id);
    runLeadQuery(LEADS, query("sort=name"), context);
    expect(LEADS.map(({ id }) => id)).toEqual(before);
  });
});

describe("links", () => {
  const roundTrips = [
    "",
    "q=leak+over+kitchen",
    "stage=new%2Cqualified",
    "source=%21referral",
    "needsPerson=yes&value=5000..",
    "value=..5000&created=7d..",
    "created=2026-12-01..2026-12-24",
    "visit=0d..%2B7d",
    "stage=new&needsPerson=no&match=any&sort=-value",
    "sort=name",
  ];
  it.each(roundTrips)("survives the address bar: %s", (text) => {
    expect(encodeQuery(query(text)).toString()).toBe(text);
  });
  it("keeps values that contain commas and percent signs", () => {
    const tricky: LeadQuery = { ...EMPTY_QUERY, clauses: [{ field: "tag", op: "is", values: ["roof, flat", "50% off", "a%2Cb"] }] };
    expect(decodeQuery(encodeQuery(tricky)).query).toEqual(tricky);
  });
  it("accepts a plus sign typed by hand", () => {
    expect(query("visit=0d..+7d").clauses).toEqual([{ field: "visit", from: { offset: 0 }, to: { offset: 7 } }]);
  });
  it("ignores parameters that belong to someone else", () => {
    expect(isUnfiltered(query("utm_campaign=x&v=medspa&constructor=1&__proto__=2"))).toBe(true);
  });
  it("keeps only the first clause for a field", () => {
    expect(query("stage=new&stage=won").clauses).toEqual([{ field: "stage", op: "is", values: ["new"] }]);
  });
  it.each([
    ["stage=frozen", /stage cannot be "frozen"/],
    ["stage=", /at least one value/],
    ["value=lots", /value needs a number/],
    ["value=9..3", /lowest number last/],
    ["value=..", /value needs a number/],
    ["created=yesterday", /created needs days/],
    ["created=2026-02-31..", /created needs days/],
    ["created=2d..9d", /first day last/],
    ["needsPerson=maybe", /yes or no/],
    ["sort=karma", /sort has to be one of/],
    ["match=some", /match has to be/],
  ])("explains what is wrong with %s and leaves it out", (text, message) => {
    const { query: decoded, problems } = decodeQuery(new URLSearchParams(text));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(message);
    expect(isUnfiltered(decoded)).toBe(true);
  });
  it("cuts a search nobody would type", () => {
    expect(query(`q=${"x".repeat(5_000)}`).search).toHaveLength(120);
  });
});

describe("in words", () => {
  const words = (text: string) => {
    const [clause] = query(text).clauses;
    const { field, relation, values } = clauseWords(clause, trade);
    return `${field} ${relation} ${values.join(" and ")}`;
  };
  it("speaks the trade's language", () => {
    expect(fieldLabel("quote", trade)).toBe("Estimate");
    expect(words("stage=booked")).toBe("Stage is Appt set");
    expect(words("quote=none")).toBe("Estimate is No estimate");
    expect(words("assignee=!luis")).toBe("Assigned to is not Luis Ortega");
    expect(words("hasVisit=yes")).toBe("Inspection booked is yes");
  });
  it("reads ranges the way people say them", () => {
    expect(words("value=5000..")).toBe("Job value is at least $5,000");
    expect(words("value=1000..5000")).toBe("Job value is between $1,000 and $5,000");
    expect(words("created=0d..0d")).toBe("Arrived is today");
    expect(words("activity=..5d")).toBe("Last activity is until 5 days ago");
    expect(words("visit=0d..%2B7d")).toBe("Next inspection is between today and 7 days from now");
  });
  it("sums up a whole query", () => {
    expect(queryWords(EMPTY_QUERY, trade)).toBe("Everyone");
    expect(queryWords(query("stage=new,won&needsPerson=yes&q=leak"), trade)).toBe(
      'Stage is any of New lead or Sold, and Needs a person is yes, matching "leak"',
    );
  });
  it("offers what is there, in a sensible order, with counts", () => {
    expect(fieldOptions("stage", LEADS, context, trade)).toEqual([
      { value: "new", label: "New lead", count: 3 },
      { value: "quoted", label: "Estimate sent", count: 1 },
      { value: "won", label: "Sold", count: 1 },
    ]);
    expect(fieldOptions("tag", LEADS, context, trade).map(({ label }) => label)).toEqual(["None", "hail", "class 4"]);
  });
  it("keeps a chosen value on offer when nobody has it any more", () => {
    expect(fieldOptions("city", LEADS, context, trade, [], ["Frisco"])).toContainEqual({ value: "Frisco", label: "Frisco", count: 0 });
  });
});

describe("editing", () => {
  it("replaces a clause where it stands and removes it by field", () => {
    const start = query("stage=new&needsPerson=yes");
    const edited = withClause(start, { field: "stage", op: "is", values: ["won"] });
    expect(edited.clauses.map(({ field }) => field)).toEqual(["stage", "needsPerson"]);
    expect(withoutClause(edited, "stage").clauses).toHaveLength(1);
    expect(start.clauses[0]).toEqual({ field: "stage", op: "is", values: ["new"] });
  });
});
