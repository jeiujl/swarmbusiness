import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  everyJob,
  jobFacets,
  jobQueryKeys,
  jobQueryParams,
  parseJobQuery,
  queryJobs,
  summarizeJobs,
} from "./query";
import type { Job } from "./types";

function job(overrides: Partial<Job> & Pick<Job, "id">): Job {
  return {
    desk: "documents",
    status: "accepted",
    receivedAt: "2026-11-03T09:12:00-05:00",
    closedAt: "2026-11-03T09:14:00-05:00",
    channel: "email",
    company: "Halden Build",
    person: "Dana Reyes",
    job: "Quote request, 14 lines",
    outcome: "Quoted from the price list.",
    value: 2_480,
    flags: [],
    reviewSeconds: 40,
    reviewer: "Mira",
    price: 9.5,
    ...overrides,
  };
}

const jobs: Job[] = [
  job({ id: "DOC-1" }),
  job({
    id: "DOC-2",
    company: "Frères Côté",
    receivedAt: "2026-11-04T23:50:00-05:00",
    flags: ["duplicate", "does-not-add-up"],
    reviewSeconds: 200,
    value: 910,
  }),
  job({
    id: "LEAD-1",
    desk: "leads",
    channel: "web-form",
    company: null,
    person: "Sam O’Neil",
    receivedAt: "2026-11-05T08:00:00-05:00",
    status: "sent-back",
    price: 9,
    value: null,
    reviewSeconds: 10,
  }),
];
const ids = (query: Parameters<typeof queryJobs>[1]) => queryJobs(jobs, query).map((j) => j.id);

describe("queryJobs", () => {
  it("returns everything, newest first, by default", () => {
    expect(ids({})).toEqual(["LEAD-1", "DOC-2", "DOC-1"]);
  });

  it("finds every word in any field, whatever the accents or apostrophes", () => {
    expect(ids({ search: "cote duplicate" })).toEqual(["DOC-2"]);
    expect(ids({ search: "o'neil" })).toEqual(["LEAD-1"]);
    expect(ids({ search: "cote quoted-nothing" })).toEqual([]);
  });

  it("combines filters", () => {
    expect(ids({ desks: ["documents"], attention: "clean" })).toEqual(["DOC-1"]);
    expect(ids({ flags: ["duplicate", "emergency"] })).toEqual(["DOC-2"]);
    expect(ids({ statuses: ["sent-back"], channels: ["web-form"] })).toEqual(["LEAD-1"]);
  });

  it("counts days in the client's own time zone", () => {
    expect(ids({ from: "2026-11-04", to: "2026-11-04" })).toEqual(["DOC-2"]);
  });

  it("puts jobs with nothing to sort by last in both directions", () => {
    expect(ids({ sort: "value", direction: "asc" })).toEqual(["DOC-2", "DOC-1", "LEAD-1"]);
    expect(ids({ sort: "value", direction: "desc" })).toEqual(["DOC-1", "DOC-2", "LEAD-1"]);
  });

  it("leaves the original list alone", () => {
    const before = jobs.map((j) => j.id);
    queryJobs(jobs, { sort: "review", direction: "asc" });
    expect(jobs.map((j) => j.id)).toEqual(before);
  });
});

describe("jobFacets", () => {
  it("counts every option when nothing is chosen", () => {
    const facets = jobFacets(jobs, {});
    expect(facets.desks).toEqual({ leads: 1, documents: 2, onboarding: 0, prospecting: 0 });
    expect(facets.flags.duplicate).toBe(1);
    expect(facets.attention).toEqual({ any: 3, flagged: 1, clean: 2 });
  });

  it("does not let a group's own choice hide its other options", () => {
    const facets = jobFacets(jobs, { desks: ["leads"] });
    expect(facets.desks.documents).toBe(2);
    expect(facets.statuses).toMatchObject({ accepted: 0, "sent-back": 1 });
  });

  it("agrees with what choosing the option would show", () => {
    const base = { search: "o", attention: "clean" as const };
    const facets = jobFacets(jobs, base);
    for (const desk of ["leads", "documents", "onboarding", "prospecting"] as const) {
      expect(facets.desks[desk]).toBe(queryJobs(jobs, { ...base, desks: [desk] }).length);
    }
  });
});

describe("summarizeJobs", () => {
  it("bills accepted jobs only", () => {
    const summary = summarizeJobs(jobs);
    expect(summary).toMatchObject({ count: 3, accepted: 2, sentBack: 1, open: 0, clean: 2 });
    expect(summary.billed).toBeCloseTo(19);
    expect(summary.byDesk.leads).toEqual({ count: 1, billed: 0, reviewSeconds: 10 });
  });

  it("reports average and median review", () => {
    const summary = summarizeJobs(jobs);
    expect(summary.averageReviewSeconds).toBeCloseTo(250 / 3);
    expect(summary.medianReviewSeconds).toBe(40);
    expect(summarizeJobs(jobs.slice(0, 2)).medianReviewSeconds).toBe(120);
  });

  it("has no average for no jobs", () => {
    expect(summarizeJobs([])).toMatchObject({
      count: 0,
      billed: 0,
      averageReviewSeconds: null,
      medianReviewSeconds: null,
    });
  });
});

describe("query addresses", () => {
  it("reads back what it wrote", () => {
    const query = {
      ...everyJob,
      search: "halden",
      desks: ["leads", "documents"] as const,
      flags: ["duplicate"] as const,
      attention: "flagged" as const,
      from: "2026-11-01",
      sort: "review" as const,
      direction: "desc" as const,
    };
    expect(parseJobQuery(jobQueryParams(query))).toEqual(query);
  });

  it("names every key it can write", () => {
    const full = {
      ...everyJob,
      search: "a",
      desks: ["leads"] as const,
      statuses: ["accepted"] as const,
      channels: ["email"] as const,
      flags: ["duplicate"] as const,
      attention: "clean" as const,
      from: "2026-11-01",
      to: "2026-11-30",
      sort: "price" as const,
    };
    expect([...jobQueryParams(full).keys()].sort()).toEqual([...jobQueryKeys].sort());
    expect(activeFilterCount(full)).toBe(6);
    expect(activeFilterCount(everyJob)).toBe(0);
  });

  it("stays empty for the starting view", () => {
    expect(jobQueryParams(everyJob).toString()).toBe("");
  });

  it("ignores values it does not know", () => {
    const params = new URLSearchParams(
      "desks=toString,leads&status=gone&flag=<b>&from=2026-13-40&sort=-secret&attention=maybe",
    );
    expect(parseJobQuery(params)).toEqual({ ...everyJob, desks: ["leads"] });
  });
});
