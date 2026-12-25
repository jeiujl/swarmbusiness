import { cn } from "@/lib/cn";
import {
  JOB_STATUS_LABEL,
  JOB_STATUS_LAMP,
  OUTCOME_LABEL,
  OUTCOME_LAMP,
  type LampTone,
} from "@/lib/labels";
import type { JobStatus, RecoveryOutcome } from "@/lib/types";
import { Lamp } from "./lamp";

const TINT: Record<LampTone, string> = {
  green: "bg-green-100 text-green-700",
  amber: "bg-amber-100 text-amber-800",
  blue: "bg-blue-100 text-blue-700",
  red: "bg-red-100 text-red-700",
  off: "bg-steel-100 text-steel-500",
};

interface TagProps {
  /** Drops the tint, for dense tables where a column of blocks would shout. */
  plain?: boolean;
  className?: string;
}

function Tag({ tone, label, plain, className }: TagProps & { tone: LampTone; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap",
        plain ? "text-ink" : ["rounded-xs px-2 py-1", TINT[tone]],
        className,
      )}
    >
      <Lamp tone={tone} size="sm" />
      {label}
    </span>
  );
}

export interface StatusTagProps extends TagProps {
  status: JobStatus;
}

/** Where a job stands. White panels only, unless `plain`. */
export function StatusTag({ status, ...rest }: StatusTagProps) {
  return <Tag tone={JOB_STATUS_LAMP[status]} label={JOB_STATUS_LABEL[status]} {...rest} />;
}

export interface OutcomeTagProps extends TagProps {
  outcome: RecoveryOutcome;
}

/** How a call ended. White panels only, unless `plain`. */
export function OutcomeTag({ outcome, ...rest }: OutcomeTagProps) {
  return <Tag tone={OUTCOME_LAMP[outcome]} label={OUTCOME_LABEL[outcome]} {...rest} />;
}
