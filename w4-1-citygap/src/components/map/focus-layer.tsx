"use client";

import { CATEGORY_MARKS } from "@/components/ui";
import type { StorefrontFocusData } from "./storefront-focus";
import { markPosition } from "./storefront-layer";

const BEYOND = "M-9000 -9000H9000V9000H-9000Z";

function circlePath([u, v]: readonly [number, number], radius: number): string {
  return `M${u - radius} ${v}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0Z`;
}

/** The catchment of the storefront in focus: how far it reaches and who already competes there. */
export function FocusLayer({ focus }: { focus: StorefrontFocusData }) {
  const { at, half, limit, rivals } = focus;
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
      {rivals.map(({ business, at: place, direct }) => (
        <g key={business.id} style={markPosition(place)}>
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
        </g>
      ))}
    </g>
  );
}
