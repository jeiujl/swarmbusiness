"use client";

import { useLayoutEffect, useRef } from "react";
import { midSentence, StageIcon } from "@/components/lead";
import { money, moneyCompact } from "@/lib/format";
import { useReducedMotion } from "@/lib/hooks";
import { useVertical } from "@/lib/store";
import type { StageKey } from "@/lib/types";
import { clamp } from "@/lib/utils";

const COUNT_UP_MS = 600;

/** A won lead gets one quiet moment: the check draws itself and the total counts up. */
function useWinMoment(stage: StageKey, value: number) {
  const icon = useRef<HTMLSpanElement>(null);
  const total = useRef<HTMLSpanElement>(null);
  const last = useRef(value);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const from = last.current;
    last.current = value;
    const node = total.current;
    if (stage !== "won" || value <= from || reducedMotion || !node) return;
    icon.current
      ?.querySelector("[data-check]")
      ?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
        duration: COUNT_UP_MS,
        easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
      });
    let frame = 0;
    const start = performance.now();
    const tick = () => {
      const t = clamp((performance.now() - start) / COUNT_UP_MS, 0, 1);
      node.textContent = moneyCompact(from + (value - from) * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      node.textContent = moneyCompact(value);
    };
  }, [stage, value, reducedMotion]);

  return { icon, total };
}

export function StageHeader({
  stage,
  count,
  value,
  headingId,
}: {
  stage: StageKey;
  count: number;
  value: number;
  headingId: string;
}) {
  const { stageLabels, lexicon } = useVertical();
  const { icon, total } = useWinMoment(stage, value);
  return (
    <header className="px-1 pb-2">
      <h2 id={headingId} className="flex items-center gap-1.5 text-sm font-medium">
        <span ref={icon} className="inline-flex">
          <StageIcon stage={stage} />
        </span>
        <span className="min-w-0 truncate">{stageLabels[stage]}</span>
        <span className="ml-auto pl-1 text-ink-3 tabular-nums">
          {count}
          <span className="sr-only"> {count === 1 ? "lead" : "leads"}</span>
        </span>
      </h2>
      <p className="mt-0.5 flex items-baseline gap-1.5 text-xs text-ink-3" title={money(value)}>
        <span ref={total} className="font-medium text-ink-2 tabular-nums">
          {moneyCompact(value)}
        </span>
        <span className="min-w-0 truncate">{midSentence(lexicon.valueLabel)}</span>
      </p>
    </header>
  );
}
