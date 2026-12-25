import type { ApiCall } from "@/components/connections/calls";

/** Two kinds of call come from elsewhere: signed mail, and the scheduler's round. */
export const canTry = ({ access }: ApiCall): boolean => access !== "signed" && access !== "scheduler";

/** Words that say nothing about which call is meant. */
const FILLER = new Set(["a", "an", "the", "all", "my", "to", "for", "of", "as", "from", "with", "how", "do", "i"]);

/** Words in any order, each somewhere in the address or in what the call does. */
export function findCalls(calls: ApiCall[], query: string): ApiCall[] {
  const words = query.toLowerCase().split(/\s+/).filter((word) => word && !FILLER.has(word));
  return calls.filter(({ method, path, summary, id }) => {
    const text = `${method} ${path} ${summary} ${id}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
