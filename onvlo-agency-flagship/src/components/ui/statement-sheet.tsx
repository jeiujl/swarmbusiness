import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/cx";
import { formatClock, formatPrice } from "@/lib/format";

export interface SheetLine {
  id: string;
  job: string;
  outcome: string;
  reviewSeconds: number;
  price: number;
}

interface StatementSheetProps {
  /** Who it is for: "Your company", or the name from a personalised link. */
  account: string;
  /** What it covers: "Sample month", "This visit". */
  period: string;
  /** Read out before the table by screen readers. */
  caption: string;
  lines: readonly SheetLine[];
  total?: { label: string; reviewSeconds?: number | null; amount: number };
  /** Shown in place of the table when there are no lines yet. */
  empty?: ReactNode;
  /** The space between the header strip and the table. The hero prints its headline here. */
  children?: ReactNode;
  footer?: ReactNode;
  /** Prints each line as it mounts. */
  printing?: boolean;
  className?: string;
}

/**
 * The statement of finished work. The site's one white object: a line only appears here
 * once a job is done and accepted.
 */
export function StatementSheet({
  account,
  period,
  caption,
  lines,
  total,
  empty,
  children,
  footer,
  printing = false,
  className,
}: StatementSheetProps) {
  return (
    <div data-paper className={cx("bg-paper text-paper-ink", className)}>
      <div className="px-[clamp(1.125rem,3vw,3rem)]">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 border-b border-paper-ink py-4 text-sm leading-snug sm:grid-cols-[1fr_1fr_auto]">
          <div className="col-span-2 font-medium sm:col-span-1">
            <dt className="sr-only">Document</dt>
            <dd>Statement of finished work</dd>
          </div>
          <div>
            <dt className="sr-only">Prepared for</dt>
            <dd className="text-paper-ink-2">{account}</dd>
          </div>
          <div className="text-right">
            <dt className="sr-only">Period</dt>
            <dd className="text-paper-ink-2">{period}</dd>
          </div>
        </dl>

        {children}

        {lines.length === 0 ? (
          empty
        ) : (
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="align-bottom text-sm text-paper-ink-2">
                <th scope="col" className="w-full py-3 pr-4 font-normal">
                  Finished job
                </th>
                <th scope="col" className="py-3 pr-4 text-right font-normal sm:pr-10 sm:whitespace-nowrap">
                  Human review
                </th>
                <th scope="col" className="py-3 text-right font-normal">
                  Price
                </th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr
                  key={line.id}
                  className="border-t border-paper-line align-top"
                  style={{ "--i": index } as CSSProperties}
                >
                  <th scope="row" className="py-4 pr-4 font-normal">
                    <span className={cx("block", printing && "print-in")}>
                      <span className="block font-medium">{line.job}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-paper-ink-2">
                        {line.outcome}
                      </span>
                    </span>
                  </th>
                  <td className="figures py-4 pr-4 text-right sm:pr-10">
                    <span className={cx("inline-block", printing && "print-in")}>
                      {formatClock(line.reviewSeconds)}
                    </span>
                  </td>
                  <td className="figures py-4 text-right">
                    <span className={cx("inline-block", printing && "print-in")}>
                      {formatPrice(line.price)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            {total ? (
              <tfoot>
                <tr className="border-t border-paper-ink align-baseline">
                  <th scope="row" className="py-5 pr-4 font-medium">
                    {total.label}
                  </th>
                  <td className="figures py-5 pr-4 text-right text-paper-ink-2 sm:pr-10">
                    {total.reviewSeconds != null ? formatClock(total.reviewSeconds) : null}
                  </td>
                  <td className="figures py-5 text-right text-metric-2">
                    {formatPrice(total.amount)}
                  </td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        )}

        {footer ? <div className="border-t border-paper-line py-5">{footer}</div> : null}
      </div>
    </div>
  );
}
