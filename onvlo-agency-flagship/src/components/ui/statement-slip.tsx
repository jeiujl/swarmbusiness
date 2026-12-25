"use client";

import type { ReactNode } from "react";
import { formatClock, formatPrice, plural } from "@/lib/format";
import { useStatement, type StatementLine } from "@/lib/statement";
import { SectionLink } from "./section-link";

interface StatementSlipProps {
  line: StatementLine;
  /** Further actions, next to the link to the statement: "Try another". */
  children?: ReactNode;
}

/**
 * How every demo ends: the job as a line on the visitor's own statement, with the seconds
 * they spent checking it. Sits on paper, at the foot of the finished work.
 */
export function StatementSlip({ line, children }: StatementSlipProps) {
  const { count } = useStatement();
  return (
    <div className="border-t border-paper-ink pt-5">
      <dl className="grid grid-cols-[1fr_auto] gap-x-8 gap-y-3 sm:grid-cols-[1fr_auto_auto] sm:gap-x-12">
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-sm text-paper-ink-2">On your statement</dt>
          <dd className="mt-1">
            <span className="print-in block font-medium">{line.job}</span>
            <span className="print-in mt-0.5 block text-sm leading-snug text-paper-ink-2">
              {line.outcome}
            </span>
          </dd>
        </div>
        <div className="sm:text-right">
          <dt className="text-sm text-paper-ink-2">Your review</dt>
          <dd className="figures mt-1">
            <span className="print-in inline-block">{formatClock(line.reviewSeconds)}</span>
          </dd>
        </div>
        <div className="text-right">
          <dt className="text-sm text-paper-ink-2">Price</dt>
          <dd className="figures mt-1">
            <span className="print-in inline-block">{formatPrice(line.price)}</span>
          </dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        {children}
        <SectionLink to="book" className="link inline-flex min-h-11 items-center text-sm">
          See your statement, {count} {plural(count, "job", "jobs")} so far
        </SectionLink>
      </div>
    </div>
  );
}
