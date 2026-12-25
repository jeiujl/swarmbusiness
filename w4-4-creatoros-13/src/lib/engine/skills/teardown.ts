import type { TeardownInput, TeardownReport } from "../types";

// STUB: replaced by the Audit & Drafts Engine.
export function tearDown(_input: TeardownInput): TeardownReport {
  return { posts: [], patterns: [], gaps: [], doNotCopy: [] };
}
