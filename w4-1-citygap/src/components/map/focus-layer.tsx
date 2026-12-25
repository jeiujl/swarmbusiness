"use client";

import { CATEGORY_MARKS } from "@/components/ui";
import { Pin } from "./pins";
import { FAR } from "./sheet";
import type { StorefrontFocusData } from "./storefront-focus";

const BEYOND = `M${-FAR} ${-FAR}H${FAR}V${FAR}H${-FAR}Z`;

function circlePath([u, v]: readonly [number, number], radius: number): string {
  return `M${u - radius} ${v}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0Z`;
}

/** The catchment of the storefront in focus, with everything beyond it held back. */
export function Catchment({ focus: { at, half, limit } }: { focus: StorefrontFocusData }) {
  return (
    <g pointerEvents="none">
      <path
        d={BEYOND + circlePath(at, limit.radius)}
        fill="var(--paper)"
        fillOpacity={0.58}
        fillRule="evenodd"
      />
      <g fill="none" stroke="var(--ink)">
        <circle
          cx={at[0]}
          cy={at[1]}
          r={limit.radius}
          strokeWidth={1.1}
          strokeOpacity={0.6}
          strokeDasharray="2 5"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={at[0]}
          cy={at[1]}
          r={half.radius}
          strokeWidth={1.5}
          strokeDasharray="6 4"
          vectorEffect="non-scaling-stroke"
        />
      </g>
    </g>
  );
}

/** Who already competes there. Shops that only overlap a little are drawn smaller. */
export function Rivals({ focus: { rivals } }: { focus: StorefrontFocusData }) {
  return (
    <g pointerEvents="none">
      {rivals.map(({ business, at, direct }) => (
        <Pin key={business.id} at={at}>
          <path
            d={CATEGORY_MARKS[business.category]}
            transform={`scale(${direct ? 1 : 0.62})`}
            fill="var(--ink)"
            fillOpacity={direct ? 1 : 0.55}
            stroke="var(--paper-raised)"
            strokeWidth={2.4}
            strokeLinejoin="round"
            paintOrder="stroke"
          />
        </Pin>
      ))}
    </g>
  );
}
