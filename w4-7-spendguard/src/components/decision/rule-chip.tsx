import { cn } from "@/lib/cn";
import { RULE_BY_ID } from "@/lib/policy/rules";
import type { RuleId } from "@/lib/types";
import { TickKey } from "./tick-key";

export interface RuleChipProps {
  ruleId: RuleId;
  /** What the rule did: its action when it triggered. */
  status: "review" | "deny";
  className?: string;
}

/** Names a rule that triggered: "Possible duplicate". It carries the rule's tick from the policy strip as its key. */
export function RuleChip({ ruleId, status, className }: RuleChipProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-sm pr-1.5 pl-1 text-xs font-medium whitespace-nowrap",
        status === "deny" ? "bg-deny-wash text-deny-ink" : "bg-review-wash text-review-ink",
        className,
      )}
    >
      <TickKey status={status} />
      {RULE_BY_ID[ruleId].chip}
    </span>
  );
}
