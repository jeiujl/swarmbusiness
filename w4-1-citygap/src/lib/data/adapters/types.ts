import type { TableId } from "../../types";
import type { ImportSource } from "../import";
import type { Cells } from "../schema";

/** An HTTP request as plain data, so a server can send it and a test can read it. */
export interface FeedRequest {
  method: "GET" | "POST";
  url: string;
  headers: Readonly<Record<string, string>>;
  body?: string;
  /** How to read the answer before it goes to `map`. */
  answer: "json" | "text";
}

/** Rows under the column names of `SCHEMAS`, and what was left out. The importer checks them. */
export interface FeedRows {
  rows: Cells[];
  skipped: { reason: string; count: number }[];
}

/**
 * A public source that can fill one of the four tables. Nothing calls it by default. To connect one,
 * send `buildRequest(query)` from a server, pass the answer to `map`, and give the rows to
 * `reviewImport` through `feedSource`. No source here needs a key.
 */
export interface FeedAdapter<Query> {
  id: string;
  label: string;
  publisher: string;
  table: TableId;
  /** What it brings, and what a dataset still needs beside it. */
  gives: string;
  lacks: string;
  licence: { name: string; url: string; attribution: string };
  documentation: string;
  /** What has been checked, and what has not. */
  tested: string;
  /** A small query for the Data page and the tests. */
  example: Query;
  buildRequest: (query: Query) => FeedRequest;
  /** Pure: the same answer always gives the same rows. Throws a `FeedError` for an answer it cannot read. */
  map: (answer: unknown, query: Query) => FeedRows;
}

/** The source answered, but not with what its documentation promises. */
export class FeedError extends Error {
  override name = "FeedError";
}

/** Counts why records were left out, in the order the reasons first came up. */
export class SkipLog {
  readonly #counts = new Map<string, number>();

  add(reason: string): void {
    this.#counts.set(reason, (this.#counts.get(reason) ?? 0) + 1);
  }

  list(): FeedRows["skipped"] {
    return [...this.#counts].map(([reason, count]) => ({ reason, count }));
  }
}

/** Mapped rows as a file for the importer, which places them, fills gaps and reports problems. */
export function feedSource<Query>(feed: FeedAdapter<Query>, { rows }: FeedRows): ImportSource {
  return { name: feed.label, text: JSON.stringify({ [feed.table]: rows }) };
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
