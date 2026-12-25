import type { ReactNode } from "react";
import { Ledger, LedgerRow, LedgerTotal } from "@/components/ui/ledger";
import { formatPercent } from "@/lib/money";
import type { Evaluation } from "@/lib/types";

export interface ConfidenceLedgerProps {
  /** The whole evaluation, or just these two parts of it. */
  evaluation: Pick<Evaluation, "confidence" | "confidenceLedger">;
  className?: string;
}

/** Shows its working: 100, less one line for each gap in the evidence, ruled off at the confidence figure. */
export function ConfidenceLedger({ evaluation, className }: ConfidenceLedgerProps) {
  const { confidence, confidenceLedger } = evaluation;
  const deductions = confidenceLedger.filter((line) => line.points < 0);
  return (
    <Ledger label="How the confidence was reached" className={className}>
      <LedgerRow label="Full confidence" value={<Points>100</Points>} />
      {deductions.map((line) => (
        <LedgerRow key={line.id} label={line.label} value={<Points>{line.points}</Points>} />
      ))}
      <LedgerTotal label="Confidence" value={formatPercent(confidence)} />
    </Ledger>
  );
}

/** Leaves room for the total's percent sign, so that ones stand under ones. */
function Points({ children }: { children: ReactNode }) {
  return <span className="mr-[1ch]">{children}</span>;
}
