import { describe, expect, it } from "vitest";
import { VERTICALS } from "@/lib/data";
import { decodeQuery, EMPTY_QUERY, encodeQuery, type LeadQuery, queryContext, type Sort } from "@/lib/query";
import type { Appointment, Lead } from "@/lib/types";
import {
  kindFilter,
  listContacts,
  nextSort,
  sortChoices,
  whereabouts,
  withKind,
} from "./contact-rows";

const NOW = new Date(2026, 0, 14, 11).getTime();
const HOUR = 3_600_000;

function person(name: string, patch: Partial<Lead> = {}): Lead {
  return {
    id: `roofing_${name.toLowerCase().replace(/\W+/g, "-")}`,
    verticalId: "roofing",
    kind: "lead",
    name,
    phone: "(214) 555-0100",
    email: "",
    textConsent: "called_us",
    language: "en",
    city: "Plano",
    serviceId: "",
    need: "Roof",
    source: "missed_call",
    stage: "new",
    value: 0,
    urgency: "flexible",
    createdAt: NOW - 48 * HOUR,
    lastActivityAt: NOW - 24 * HOUR,
    firstResponseMs: 3000,
    answeredBy: "ai",
    afterHours: false,
    aiPaused: false,
    score: 50,
    summary: "",
    qualification: [],
    assigneeId: "",
    tags: [],
    unread: 0,
    ...patch,
  };
}

const people = [
  person("Yesenia Núñez", { need: "Kitchen leak", stage: "booked", value: 690, city: "Irving" }),
  person("Bobby Haskins", {
    stage: "qualified",
    value: 13_400,
    lastActivityAt: NOW - HOUR,
    phone: "(972) 555-0187",
  }),
  person("Dana Whitlock", { company: "Meridian Dental", stage: "won", firstResponseMs: 190_000 }),
  person("Patti Swofford", { firstResponseMs: null, answeredBy: null }),
  person("Carol Dietz", { kind: "customer", need: "Leak came back" }),
  person("Brent", { kind: "other", city: "Unknown", lastActivityAt: NOW - 60_000 }),
];
const visit = {
  id: "a1",
  leadId: people[0].id,
  title: "Roof inspection",
  customer: "Yesenia Núñez",
  assigneeId: "",
  startAt: NOW + 20 * HOUR,
  durationMin: 60,
  location: "",
  status: "confirmed",
  bookedBy: "ai",
} satisfies Appointment;
const context = queryContext(VERTICALS.roofing, { quotes: [], appointments: [visit] }, NOW);

const list = (patch: Partial<LeadQuery> = {}) =>
  listContacts(people, { ...EMPTY_QUERY, ...patch }, context);
const names = (patch?: Partial<LeadQuery>) => list(patch).rows.map(({ lead }) => lead.name);

describe("contact list", () => {
  it("opens with whoever was last in touch", () => {
    expect(names().slice(0, 2)).toEqual(["Brent", "Bobby Haskins"]);
    expect(names()).toHaveLength(people.length);
  });

  it.each([
    ["a name without its accents", "nunez", ["Yesenia Núñez"]],
    ["a company", "meridian", ["Dana Whitlock"]],
    ["a phone number as people type it", "972-555-0187", ["Bobby Haskins"]],
    ["the last four digits", "0187", ["Bobby Haskins"]],
    ["what they need", "leak", ["Yesenia Núñez", "Carol Dietz"]],
    ["a city", "irving", ["Yesenia Núñez"]],
    ["two things at once", "leak irving", ["Yesenia Núñez"]],
    ["nobody", "gutters", []],
  ])("finds %s", (_, search, expected) => {
    expect(names({ search }).sort()).toEqual([...expected].sort());
  });

  it("counts every kind within the search, whichever one is picked", () => {
    const { rows, counts } = listContacts(
      people,
      withKind({ ...EMPTY_QUERY, search: "leak" }, "customer"),
      context,
    );
    expect(rows.map(({ lead }) => lead.name)).toEqual(["Carol Dietz"]);
    expect(counts).toEqual({ all: 2, lead: 1, customer: 1, other: 0 });
  });

  it("puts people without a place on the board after it", () => {
    const sort = { key: "stage", direction: "asc" } as const;
    expect(names({ sort })).toEqual([
      "Patti Swofford",
      "Bobby Haskins",
      "Yesenia Núñez",
      "Dana Whitlock",
      "Brent",
      "Carol Dietz",
    ]);
    expect(names({ sort: { ...sort, direction: "desc" } }).slice(-2).sort()).toEqual([
      "Brent",
      "Carol Dietz",
    ]);
  });

  it("keeps people nobody has answered out of the fastest and the slowest", () => {
    const slowest = names({ sort: { key: "response", direction: "desc" } });
    const fastest = names({ sort: { key: "response", direction: "asc" } });
    expect(slowest[0]).toBe("Dana Whitlock");
    expect([slowest.at(-1), fastest.at(-1)]).toEqual(["Patti Swofford", "Patti Swofford"]);
  });

  it("knows each person's next visit", () => {
    const rows = list().rows.filter(({ visitAt }) => visitAt !== null);
    expect(rows.map(({ lead, visitAt }) => [lead.name, visitAt])).toEqual([
      ["Yesenia Núñez", visit.startAt],
    ]);
  });

  it("copes with nobody and with one person", () => {
    expect(listContacts([], EMPTY_QUERY, context)).toEqual({
      rows: [],
      counts: { all: 0, lead: 0, customer: 0, other: 0 },
    });
    expect(listContacts([people[0]], EMPTY_QUERY, context).rows).toHaveLength(1);
  });
});

describe("kind", () => {
  it("survives a trip through the address bar", () => {
    for (const kind of ["all", "lead", "customer", "other"] as const) {
      const { query } = decodeQuery(encodeQuery(withKind(EMPTY_QUERY, kind)));
      expect(kindFilter(query)).toBe(kind);
    }
  });

  it("shows all when a link asks for something a tab cannot show", () => {
    const { query } = decodeQuery(new URLSearchParams("kind=lead,customer"));
    expect(kindFilter(query)).toBe("all");
  });
});

describe("sorting", () => {
  it("starts with the end people look for, then turns around", () => {
    const start: Sort = EMPTY_QUERY.sort;
    const byValue = nextSort(start, "value");
    expect(byValue).toEqual({ key: "value", direction: "desc" });
    expect(nextSort(byValue, "value")).toEqual({ key: "value", direction: "asc" });
    expect(nextSort(byValue, "name")).toEqual({ key: "name", direction: "asc" });
  });

  it("offers the default order on a phone too", () => {
    expect(sortChoices("Job value").map(({ sort }) => sort)).toContainEqual(EMPTY_QUERY.sort);
  });
});

describe("whereabouts", () => {
  it.each([
    [{ city: "Plano" }, "Plano"],
    [{ company: "Meridian Dental", city: "Plano" }, "Meridian Dental, Plano"],
    [{ company: "Meridian Dental", city: "Unknown" }, "Meridian Dental"],
    [{ city: "Unknown" }, ""],
  ])("%o reads %j", (lead, expected) => {
    expect(whereabouts(lead)).toBe(expected);
  });
});
