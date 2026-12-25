import type { WorkspaceData } from "@/lib/types";

/**
 * Remembers results per workspace object. Data is never mutated, so an object
 * that is still the same has the same totals, and calling these in render costs
 * a lookup. The same arguments return the same reference, which keeps React
 * selectors quiet. Old data is collected along with its results.
 */
export function memoized<Args extends readonly unknown[], Result>(
  compute: (data: WorkspaceData, ...args: Args) => Result,
): (data: WorkspaceData, ...args: Args) => Result {
  const results = new WeakMap<WorkspaceData, Map<string, Result>>();
  return (data, ...args) => {
    let byArgs = results.get(data);
    if (!byArgs) {
      byArgs = new Map();
      results.set(data, byArgs);
    }
    const key = JSON.stringify(args);
    const known = byArgs.get(key);
    if (known !== undefined) return known;
    const result = compute(data, ...args);
    byArgs.set(key, result);
    return result;
  };
}
