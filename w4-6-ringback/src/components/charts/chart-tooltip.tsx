"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { place, raise } from "../ui/place";
import { Swatch } from "./legend";

export interface TooltipLine {
  /** Matches the mark. Leave it out when there is only one series. */
  fill?: string;
  /** Already formatted: "3", "$2,600". */
  value: string;
  label: string;
}

export interface ChartTooltipProps {
  /** Finds the mark it points at. */
  anchor: () => Element | null;
  title: string;
  lines: readonly TooltipLine[];
  /** What a click does, when it does something. */
  hint?: ReactNode;
}

/**
 * The exact values of one mark, on hover and on keyboard focus. Render it while there is a mark to
 * point at. Screen readers skip it: the mark has the same words as its name.
 */
export function ChartTooltip({ anchor, title, lines, hint }: ChartTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (ref.current) raise(ref.current);
  }, []);

  // After every render, because the mark may have changed. Unlike a button's tooltip it stays through
  // a scroll: moving to a mark with the keyboard is often what scrolls the page.
  useLayoutEffect(() => {
    const settle = () => {
      const mark = anchor();
      if (ref.current && mark) {
        place(ref.current, mark, { side: "top", align: "center", gap: 6 });
      }
    };
    settle();
    window.addEventListener("scroll", settle, { capture: true, passive: true });
    window.addEventListener("resize", settle);
    return () => {
      window.removeEventListener("scroll", settle, { capture: true });
      window.removeEventListener("resize", settle);
    };
  });

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-auto z-50 m-0 w-max max-w-64 rounded-sm border border-navy-700 bg-handset px-3 py-2 text-left text-sm text-white print:hidden"
    >
      <p className="text-steel-300">{title}</p>
      {lines.map((line) => (
        <p key={line.label} className="mt-1 flex items-baseline gap-2">
          {line.fill && <Swatch fill={line.fill} />}
          <span className="font-semibold tabular-nums">{line.value}</span>
          <span>{line.label}</span>
        </p>
      ))}
      {hint && <p className="mt-1.5 text-xs text-steel-300">{hint}</p>}
    </div>
  );
}
