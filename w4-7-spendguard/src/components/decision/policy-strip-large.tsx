"use client";

import { type KeyboardEvent, useRef, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { useScrollFocus } from "@/components/ui/use-scroll-focus";
import { cn } from "@/lib/cn";
import { RULE_BY_ID, type RuleGroup } from "@/lib/policy/rules";
import type { CheckStatus, RuleCheck, RuleId } from "@/lib/types";
import { ARRIVAL, arriveAfter, tickDelay } from "./arrival";
import { describeChecks } from "./describe-checks";
import { TICK_FILL, TICK_HEIGHT, TICK_WIDTH, tickShape } from "./strip-geometry";

const SCALE = 3;
const TICK = TICK_WIDTH * SCALE;
/** 24px from tick to tick, so each one is a fair target. */
const PITCH = 24;
const GROUP_SPACE = 8;
const CALLOUT_ROW = 20;
const BRACKET_SPACE = 28;

export const GROUP_LABEL: Record<RuleGroup, string> = {
  vendor: "Vendor",
  scope: "Scope",
  money: "Money",
  pattern: "Pattern",
  context: "Context",
};

export const STATUS_WORDS: Record<CheckStatus, string> = {
  pass: "Passed",
  review: "Needs a person",
  deny: "Denied",
  off: "Turned off",
  na: "Does not apply",
};

interface LargePolicyStripProps {
  checks: readonly RuleCheck[];
  arriving: boolean;
  onSelectRule?: (ruleId: RuleId) => void;
  className?: string;
}

/**
 * The row strip at three times the size, annotated. The rules that triggered are named above it on leader lines: the
 * leftmost gets the highest label, so a leader never crosses a label however many trigger. The five rule groups are
 * bracketed below it.
 */
export function LargePolicyStrip({ checks, arriving, onSelectRule, className }: LargePolicyStripProps) {
  const [current, setCurrent] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const areaTabIndex = useScrollFocus(area);
  const columns = layOut(checks);
  const callouts = columns.filter(({ check }) => check.status === "deny" || check.status === "review");
  const label = describeChecks(checks);
  const tallest = Math.max(...checks.map((check) => TICK_HEIGHT[check.status])) * SCALE;
  const calloutSpace = Math.max(1, callouts.length) * CALLOUT_ROW + 6;
  const base = calloutSpace + tallest;
  const width = columns[columns.length - 1].x + TICK;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: columns.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const index = (next + columns.length) % columns.length;
    setCurrent(index);
    event.currentTarget.querySelectorAll<HTMLElement>("button")[index]?.focus();
  }

  return (
    // The drawing has one size. On a window too narrow for its longest label it scrolls by itself, and the page does not.
    <div ref={area} tabIndex={areaTabIndex} className={cn("max-w-full max-[24rem]:overflow-x-auto", className)}>
      <div
        role={onSelectRule ? "group" : "img"}
        aria-label={onSelectRule ? `Twelve checks. ${label}` : label}
        onKeyDown={onSelectRule ? onKeyDown : undefined}
        className="relative"
        style={{ width, height: base + BRACKET_SPACE }}
      >
        <svg width={width} height={base + BRACKET_SPACE} aria-hidden className="absolute inset-0 overflow-visible">
          {columns.map(({ check, x }, index) => (
            <rect
              key={check.ruleId}
              {...tickShape(check.status, x, base, SCALE)}
              className={cn(TICK_FILL[check.status], arriving && "arrive-tick")}
              style={arriving ? arriveAfter(tickDelay(index)) : undefined}
            />
          ))}
          {callouts.map(({ check, x }, row) => {
            const center = x + TICK / 2;
            const labelY = row * CALLOUT_ROW + CALLOUT_ROW / 2 + 0.5;
            const elbow = check.ruleId === "confidenceFloor" ? -6 : 6;
            return (
              <path
                key={check.ruleId}
                d={`M${center} ${base - TICK_HEIGHT[check.status] * SCALE - 3}V${labelY}h${elbow}`}
                className={cn(
                  "fill-none",
                  check.status === "deny" ? "stroke-deny" : "stroke-review",
                  arriving && "arrive-fade",
                )}
                style={arriving ? arriveAfter(ARRIVAL.stampAt) : undefined}
              />
            );
          })}
          {groupsOf(columns).map(({ group, from, to }) => (
            <path key={group} d={`M${from} ${base + 5.5}H${to}`} className="stroke-line-strong" />
          ))}
        </svg>

        {callouts.length === 0 ? (
          <span className="absolute top-0 left-0 text-sm leading-5 whitespace-nowrap text-ink-2">{label}</span>
        ) : null}
        {callouts.map(({ check, x }, row) => {
          // The last check only triggers when no other did, so its label can run to the left without meeting one.
          const last = check.ruleId === "confidenceFloor";
          const at = x + TICK / 2;
          return (
            <span
              key={check.ruleId}
              className={cn(
                "absolute text-sm leading-5 font-medium whitespace-nowrap",
                check.status === "deny" ? "text-deny-ink" : "text-review-ink",
                arriving && "arrive-fade",
              )}
              style={{
                top: row * CALLOUT_ROW,
                ...(last ? { right: width - at + 10 } : { left: at + 10 }),
                ...arriveAfter(ARRIVAL.stampAt),
              }}
            >
              {RULE_BY_ID[check.ruleId].chip}
            </span>
          );
        })}
        {groupsOf(columns).map(({ group, from }) => (
          <span key={group} className="absolute text-xs text-ink-3" style={{ left: from, top: base + 10 }}>
            {GROUP_LABEL[group]}
          </span>
        ))}

        {columns.map(({ check, x }, index) => {
          // From the ticks down over the group names: at least 24px each way, however short the ticks are.
          const place = { left: x - (PITCH - TICK) / 2, top: calloutSpace, width: PITCH, height: tallest + BRACKET_SPACE };
          const rule = RULE_BY_ID[check.ruleId];
          return (
            <Tooltip key={check.ruleId} content={<CheckNote check={check} />} side="bottom" silent>
              {onSelectRule ? (
                <button
                  type="button"
                  tabIndex={index === current ? 0 : -1}
                  aria-label={`${rule.name}. ${STATUS_WORDS[check.status]}. ${check.finding}`}
                  onFocus={() => setCurrent(index)}
                  onClick={() => onSelectRule(check.ruleId)}
                  className="absolute rounded-md outline-offset-0 hover:bg-ink/6"
                  style={place}
                />
              ) : (
                <span className="absolute rounded-md hover:bg-ink/6" style={place} />
              )}
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}

function CheckNote({ check }: { check: RuleCheck }) {
  return (
    <span className="block">
      <span className="flex justify-between gap-4">
        <span className="font-medium">{RULE_BY_ID[check.ruleId].name}</span>
        <span className="text-ink-2">{STATUS_WORDS[check.status]}</span>
      </span>
      <span className="mt-0.5 block text-ink-2">{check.finding}</span>
    </span>
  );
}

interface Column {
  check: RuleCheck;
  group: RuleGroup;
  x: number;
}

function layOut(checks: readonly RuleCheck[]): Column[] {
  let x = 0;
  return checks.map((check, index) => {
    const { group } = RULE_BY_ID[check.ruleId];
    if (index > 0) x += PITCH + (group === RULE_BY_ID[checks[index - 1].ruleId].group ? 0 : GROUP_SPACE);
    return { check, group, x };
  });
}

function groupsOf(columns: readonly Column[]): { group: RuleGroup; from: number; to: number }[] {
  const groups = new Map<RuleGroup, { group: RuleGroup; from: number; to: number }>();
  for (const { group, x } of columns) {
    const known = groups.get(group);
    if (known) known.to = x + TICK;
    else groups.set(group, { group, from: x, to: x + TICK });
  }
  return [...groups.values()];
}
