import * as fc from "fast-check";

// A generated list may be as long as its test says. Without this, "up to 50 commands" would stop at ten.
fc.configureGlobal({ defaultSizeToMaxWhenMaxSpecified: true });

/** The same cases in every run, so that a red test always means a real change. `FC_SEED=1 npx vitest` tries others. */
const seed = Number(process.env.FC_SEED ?? 20_261_217);

/** How many cases a property is checked on. */
export const cases = (numRuns: number): { numRuns: number; seed: number } => ({ numRuns, seed });
