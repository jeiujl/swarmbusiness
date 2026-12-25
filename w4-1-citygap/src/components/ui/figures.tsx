import type { ReactNode } from "react";

/** A number with its sign, currency and scale, but not its unit: "$6.6M", "−25%", "120+". */
const FIGURE = /([+−]?\$?\d(?:[\d,.]*\d)?(?:[KMB%]|\+)?)/;

/**
 * Text that mixes figures and words, such as "$6.6M to $9.1M" or "1.4 km". Digits take the figure
 * face and words keep the text face.
 */
export function Figures({ children }: { children: string }): ReactNode {
  return children.split(FIGURE).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="figure">
        {part}
      </span>
    ) : (
      part
    ),
  );
}
