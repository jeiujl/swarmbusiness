import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { RULE_BY_ID } from "@/lib/policy/rules";
import type { RuleCheck, RuleId } from "@/lib/types";
import { arriveAfter, tickDelay } from "./arrival";
import { describeChecks } from "./describe-checks";
import { LargePolicyStrip } from "./policy-strip-large";
import { STRIP_HEIGHT, STRIP_WIDTH, TICK_FILL, TICK_X, tickShape } from "./strip-geometry";
import { TickKey } from "./tick-key";

export interface PolicyStripProps {
  /** `evaluation.checks`: one per rule, in rule order. */
  checks: readonly RuleCheck[];
  /** `row` is 89 by 16px for tables. `large` names what triggered and labels the five groups, for a request's detail. */
  size?: "row" | "large";
  /** Plays the arrival once: the ticks rise in rule order. Set it only on a request that has just come in. */
  arriving?: boolean;
  /** Large only. Makes every tick a button, for example to jump to that check in the list below. */
  onSelectRule?: (ruleId: RuleId) => void;
  className?: string;
}

/**
 * The twelve checks as twelve ticks, always in rule order, so a position always means the same rule. A short neutral
 * tick passed, a taller amber one asked for a person, a full-height red one denied, a dot was off or did not apply.
 */
export function PolicyStrip({ checks, size = "row", arriving = false, onSelectRule, className }: PolicyStripProps) {
  if (size === "large") {
    return <LargePolicyStrip checks={checks} arriving={arriving} onSelectRule={onSelectRule} className={className} />;
  }
  return (
    <Tooltip content={<StripSummary checks={checks} />} silent>
      <span role="img" aria-label={describeChecks(checks)} className={cn("inline-block shrink-0 align-baseline", className)}>
        <svg width={STRIP_WIDTH} height={STRIP_HEIGHT} aria-hidden className="block">
          {checks.map((check, index) => (
            <rect
              key={check.ruleId}
              {...tickShape(check.status, TICK_X[index], STRIP_HEIGHT)}
              className={cn(TICK_FILL[check.status], arriving && "arrive-tick")}
              style={arriving ? arriveAfter(tickDelay(index)) : undefined}
            />
          ))}
        </svg>
      </span>
    </Tooltip>
  );
}

function StripSummary({ checks }: { checks: readonly RuleCheck[] }) {
  const triggered = checks.filter((check) => check.status === "deny" || check.status === "review");
  if (triggered.length === 0) return describeChecks(checks);
  return (
    <span className="block">
      <span className="text-ink-2">
        {triggered.length} of {checks.length} checks triggered
      </span>
      {triggered.map((check) => (
        <span key={check.ruleId} className="mt-0.5 flex items-center gap-2 font-medium">
          <TickKey status={check.status} />
          {RULE_BY_ID[check.ruleId].chip}
        </span>
      ))}
    </span>
  );
}
