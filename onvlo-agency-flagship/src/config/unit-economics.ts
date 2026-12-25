/**
 * What one finished job costs us to deliver. A worked example, not measured results: the
 * page and the pitch both label it that way and show these inputs. Replace them with real
 * averages when there are some, and everything that quotes a margin follows.
 */
export const jobCosts = {
  /** Models and tooling for one job, in dollars. */
  tooling: 0.55,
  /** Exceptions, rework and questions, spread across every job. */
  exceptions: 0.9,
  /** One minute of a reviewer's time, at $45 an hour all in. */
  reviewPerMinute: 0.75,
} as const;

export type JobCosts = { readonly [Cost in keyof typeof jobCosts]: number };

export interface JobEconomics {
  price: number;
  tooling: number;
  exceptions: number;
  /** Human review, the part that falls as the system gets better. */
  review: number;
  margin: number;
  /** Margin as a share of the price: 0.73 is 73%. Negative when a job loses money. */
  marginShare: number;
}

/**
 * Splits the price of one job. Human review comes out of our margin and never goes on the
 * client's bill, so the only way to earn more on a fixed price is to need less of it.
 */
export function jobEconomics(
  price: number,
  reviewSeconds: number,
  costs: JobCosts = jobCosts,
): JobEconomics {
  const review = (reviewSeconds / 60) * costs.reviewPerMinute;
  const margin = price - costs.tooling - costs.exceptions - review;
  return {
    price,
    tooling: costs.tooling,
    exceptions: costs.exceptions,
    review,
    margin,
    marginShare: price > 0 ? margin / price : 0,
  };
}
