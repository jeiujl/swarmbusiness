import { Segmented } from "@/components/ui/toggles";
import type { ReportPeriod } from "@/lib/period";

export interface PeriodControlProps {
  value: ReportPeriod;
  offered: readonly ReportPeriod[];
  /** Left out while the page is still loading. */
  onChange?: (days: ReportPeriod) => void;
}

/** "7 days", "30 days", and longer ones once there is the history for them. */
export function PeriodControl({ value, offered, onChange }: PeriodControlProps) {
  return (
    <Segmented
      label="Period"
      value={String(value)}
      options={offered.map((days) => ({ value: String(days), label: `${days} days` }))}
      onChange={(picked) => {
        const days = offered.find((candidate) => String(candidate) === picked);
        if (days) onChange?.(days);
      }}
    />
  );
}
