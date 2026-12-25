import { deskList, desks, isDeskId, type DeskId } from "@/config/rate-card";
import {
  billedAmount,
  channelLabels,
  channels,
  flagCodes,
  flagLabels,
  jobStatuses,
  statusLabels,
  type Channel,
  type FlagCode,
  type Job,
  type JobStatus,
} from "./types";

export const jobSorts = [
  "received",
  "closed",
  "company",
  "desk",
  "value",
  "review",
  "price",
] as const;
export type JobSort = (typeof jobSorts)[number];

/** One question asked of the ledger. An empty list leaves that field unfiltered. */
export interface JobQuery {
  /** Every word has to appear somewhere in the job. */
  search: string;
  desks: readonly DeskId[];
  statuses: readonly JobStatus[];
  channels: readonly Channel[];
  /** Any of these. */
  flags: readonly FlagCode[];
  /** "flagged" had something doubtful in it, "clean" did not. */
  attention: "any" | "flagged" | "clean";
  /** First and last day received, as YYYY-MM-DD. Both days count. */
  from: string | null;
  to: string | null;
  sort: JobSort;
  direction: "asc" | "desc";
}

export const everyJob: JobQuery = {
  search: "",
  desks: [],
  statuses: [],
  channels: [],
  flags: [],
  attention: "any",
  from: null,
  to: null,
  sort: "received",
  direction: "desc",
};

function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}

const searchable = new WeakMap<Job, string>();

function searchText(job: Job): string {
  let text = searchable.get(job);
  if (text === undefined) {
    text = plain(
      [
        job.id,
        job.company,
        job.person,
        job.job,
        job.outcome,
        job.reviewer,
        desks[job.desk].name,
        statusLabels[job.status],
        channelLabels[job.channel],
        ...job.flags.map((flag) => flagLabels[flag]),
      ]
        .filter(Boolean)
        .join(" \n "),
    );
    searchable.set(job, text);
  }
  return text;
}

const deskOrder = new Map(deskList.map((desk, index) => [desk.id, index]));

function sortValue(job: Job, sort: JobSort): string | number | null {
  switch (sort) {
    case "received":
      return Date.parse(job.receivedAt);
    case "closed":
      return job.closedAt === null ? null : Date.parse(job.closedAt);
    case "company":
      return job.company === null && job.person === null
        ? null
        : plain(job.company ?? job.person ?? "");
    case "desk":
      return deskOrder.get(job.desk) ?? null;
    case "value":
      return job.value;
    case "review":
      return job.reviewSeconds;
    case "price":
      return billedAmount(job);
  }
}

function compare(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en");
}

/** The filters that offer a fixed list of options. */
type Facet = "desks" | "statuses" | "channels" | "flags" | "attention";

const facetTests: Record<Facet, (job: Job, query: JobQuery) => boolean> = {
  desks: (job, q) => q.desks.length === 0 || q.desks.includes(job.desk),
  statuses: (job, q) => q.statuses.length === 0 || q.statuses.includes(job.status),
  channels: (job, q) => q.channels.length === 0 || q.channels.includes(job.channel),
  flags: (job, q) => q.flags.length === 0 || q.flags.some((flag) => job.flags.includes(flag)),
  attention: (job, q) =>
    q.attention === "any" || (q.attention === "flagged") === job.flags.length > 0,
};
const facetNames = Object.keys(facetTests) as Facet[];

function searchWords(query: JobQuery): string[] {
  return plain(query.search).split(/\s+/).filter(Boolean);
}

function passesSearchAndDates(job: Job, query: JobQuery, words: readonly string[]): boolean {
  const day = job.receivedAt.slice(0, 10);
  if (query.from !== null && day < query.from) return false;
  if (query.to !== null && day > query.to) return false;
  if (words.length === 0) return true;
  const text = searchText(job);
  return words.every((word) => text.includes(word));
}

/** Filters and sorts. Jobs with nothing to sort by go last in either direction. */
export function queryJobs<T extends Job>(jobs: readonly T[], query: Partial<JobQuery>): T[] {
  const q = { ...everyJob, ...query };
  const words = searchWords(q);
  const direction = q.direction === "asc" ? 1 : -1;

  return jobs
    .filter(
      (job) =>
        facetNames.every((name) => facetTests[name](job, q)) && passesSearchAndDates(job, q, words),
    )
    .map((job) => ({ job, key: sortValue(job, q.sort) }))
    .sort((a, b) => {
      if (a.key === null || b.key === null) {
        if (a.key !== b.key) return a.key === null ? 1 : -1;
      } else {
        const order = compare(a.key, b.key) * direction;
        if (order !== 0) return order;
      }
      return (
        Date.parse(b.job.receivedAt) - Date.parse(a.job.receivedAt) ||
        compare(a.job.id, b.job.id)
      );
    })
    .map(({ job }) => job);
}

export interface JobFacets {
  desks: Record<DeskId, number>;
  statuses: Record<JobStatus, number>;
  channels: Record<Channel, number>;
  flags: Record<FlagCode, number>;
  attention: Record<JobQuery["attention"], number>;
}

function zeros<K extends string>(keys: readonly K[]): Record<K, number> {
  return Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
}

/**
 * How many jobs each option would show, given everything else that is chosen. This is the
 * figure to print beside a filter: an option's own group never counts against it.
 */
export function jobFacets(jobs: readonly Job[], query: Partial<JobQuery>): JobFacets {
  const q = { ...everyJob, ...query };
  const words = searchWords(q);
  const counts: JobFacets = {
    desks: zeros(deskList.map((desk) => desk.id)),
    statuses: zeros(jobStatuses),
    channels: zeros(channels),
    flags: zeros(flagCodes),
    attention: zeros(["any", "flagged", "clean"]),
  };

  for (const job of jobs) {
    if (!passesSearchAndDates(job, q, words)) continue;
    const failed = facetNames.filter((name) => !facetTests[name](job, q));
    if (failed.length > 1) continue;
    const counted = (name: Facet) => failed.length === 0 || failed[0] === name;
    if (counted("desks")) counts.desks[job.desk] += 1;
    if (counted("statuses")) counts.statuses[job.status] += 1;
    if (counted("channels")) counts.channels[job.channel] += 1;
    if (counted("flags")) for (const flag of job.flags) counts.flags[flag] += 1;
    if (counted("attention")) {
      counts.attention.any += 1;
      counts.attention[job.flags.length > 0 ? "flagged" : "clean"] += 1;
    }
  }
  return counts;
}

/** How many filters are on. Search and sorting are not counted. */
export function activeFilterCount(query: JobQuery): number {
  return (
    query.desks.length +
    query.statuses.length +
    query.channels.length +
    query.flags.length +
    (query.attention === "any" ? 0 : 1) +
    (query.from === null && query.to === null ? 0 : 1)
  );
}

export interface JobSummary {
  count: number;
  accepted: number;
  sentBack: number;
  open: number;
  /** Dollars on the statement: accepted jobs only. */
  billed: number;
  /** Dollars that passed through the desks, where known. */
  value: number;
  reviewSeconds: number;
  /** Human review per job. Null when there are no jobs. */
  averageReviewSeconds: number | null;
  medianReviewSeconds: number | null;
  /** Jobs with nothing doubtful in them. */
  clean: number;
  byDesk: Record<DeskId, { count: number; billed: number; reviewSeconds: number }>;
  /** Most common first. */
  byFlag: ReadonlyArray<{ flag: FlagCode; count: number }>;
}

export function summarizeJobs(jobs: readonly Job[]): JobSummary {
  const byDesk = Object.fromEntries(
    deskList.map((desk) => [desk.id, { count: 0, billed: 0, reviewSeconds: 0 }]),
  ) as JobSummary["byDesk"];
  const flagCounts = new Map<FlagCode, number>();
  let accepted = 0;
  let sentBack = 0;
  let billed = 0;
  let value = 0;
  let reviewSeconds = 0;
  let clean = 0;

  for (const job of jobs) {
    const amount = billedAmount(job);
    if (job.status === "accepted") accepted += 1;
    if (job.status === "sent-back") sentBack += 1;
    if (job.flags.length === 0) clean += 1;
    billed += amount;
    value += job.value ?? 0;
    reviewSeconds += job.reviewSeconds;
    byDesk[job.desk].count += 1;
    byDesk[job.desk].billed += amount;
    byDesk[job.desk].reviewSeconds += job.reviewSeconds;
    for (const flag of job.flags) flagCounts.set(flag, (flagCounts.get(flag) ?? 0) + 1);
  }

  const times = jobs.map((job) => job.reviewSeconds).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const median =
    times.length === 0
      ? null
      : times.length % 2 === 1
        ? times[middle]
        : (times[middle - 1] + times[middle]) / 2;

  return {
    count: jobs.length,
    accepted,
    sentBack,
    open: jobs.length - accepted - sentBack,
    billed,
    value,
    reviewSeconds,
    averageReviewSeconds: jobs.length === 0 ? null : reviewSeconds / jobs.length,
    medianReviewSeconds: median,
    clean,
    byDesk,
    byFlag: [...flagCounts]
      .map(([flag, count]) => ({ flag, count }))
      .sort((a, b) => b.count - a.count || a.flag.localeCompare(b.flag)),
  };
}

const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function listOf<T extends string>(text: string | null, allowed: readonly T[]): T[] {
  if (!text) return [];
  const asked = new Set(text.split(","));
  return allowed.filter((value) => asked.has(value));
}

/**
 * Reads a query from an address. Unknown values are ignored. The names stay clear of the
 * ones personalised links use, so both can sit in the same address.
 */
export function parseJobQuery(params: URLSearchParams): JobQuery {
  const sortText = params.get("sort") ?? "";
  const sortKey = sortText.replace(/^-/, "");
  const sorted = (jobSorts as readonly string[]).includes(sortKey);
  const attention = params.get("attention");
  const from = params.get("from");
  const to = params.get("to");
  return {
    search: (params.get("q") ?? "").slice(0, 120),
    desks: listOf(
      params.get("desks"),
      deskList.map((desk) => desk.id),
    ).filter(isDeskId),
    statuses: listOf(params.get("status"), jobStatuses),
    channels: listOf(params.get("channel"), channels),
    flags: listOf(params.get("flag"), flagCodes),
    attention: attention === "flagged" || attention === "clean" ? attention : "any",
    from: from && DAY.test(from) ? from : null,
    to: to && DAY.test(to) ? to : null,
    sort: sorted ? (sortKey as JobSort) : everyJob.sort,
    direction: sorted ? (sortText.startsWith("-") ? "desc" : "asc") : everyJob.direction,
  };
}

/** Every name jobQueryParams can write. */
export const jobQueryKeys = [
  "q",
  "desks",
  "status",
  "channel",
  "flag",
  "attention",
  "from",
  "to",
  "sort",
] as const;

/** The address for a query. Whatever matches the starting view is left out. */
export function jobQueryParams(query: JobQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.search.trim()) params.set("q", query.search.trim());
  if (query.desks.length > 0) params.set("desks", query.desks.join(","));
  if (query.statuses.length > 0) params.set("status", query.statuses.join(","));
  if (query.channels.length > 0) params.set("channel", query.channels.join(","));
  if (query.flags.length > 0) params.set("flag", query.flags.join(","));
  if (query.attention !== "any") params.set("attention", query.attention);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.sort !== everyJob.sort || query.direction !== everyJob.direction) {
    params.set("sort", `${query.direction === "desc" ? "-" : ""}${query.sort}`);
  }
  return params;
}
