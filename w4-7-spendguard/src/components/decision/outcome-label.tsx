import { OUTCOME_LABEL } from "@/lib/analytics";
import { cn } from "@/lib/cn";
import type { Decision, Outcome } from "@/lib/types";
import { DECISION_LOOK } from "./decision-look";

const LOOKS_LIKE: Record<Outcome, Decision> = {
  "auto-approved": "APPROVE",
  "approved-by-reviewer": "APPROVE",
  waiting: "REVIEW",
  "auto-denied": "DENY",
  "denied-by-reviewer": "DENY",
};

/** Where a request ended up, once people are taken into account. The stamp says what the engine decided. */
export function OutcomeLabel({ outcome, className }: { outcome: Outcome; className?: string }) {
  const { icon: Icon, text } = DECISION_LOOK[LOOKS_LIKE[outcome]];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", className)}>
      <Icon size={14} strokeWidth={2.25} aria-hidden className={cn("shrink-0", text)} />
      {OUTCOME_LABEL[outcome]}
    </span>
  );
}
