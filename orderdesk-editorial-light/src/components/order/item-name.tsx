import clsx from "clsx";
import type { Sku } from "@/lib/types";

type Named = Pick<Sku, "mpn" | "brand" | "description">;

/**
 * Part number, maker, description, in the order a counter person says them.
 * Never cut short: a description that does not fit beside the part number goes
 * under it.
 */
export function ItemName({
  item,
  struck = false,
  wrap = false,
  className,
}: {
  item: Named;
  /** Something else is about to take its place. */
  struck?: boolean;
  /** Runs on as one sentence, for lists where every entry is a paragraph anyway. */
  wrap?: boolean;
  className?: string;
}) {
  const number = <span className="font-semibold wrap-anywhere">{item.mpn}</span>;
  return (
    <span className={clsx("min-w-0", wrap ? "block" : "flex flex-wrap items-baseline gap-x-2", className)}>
      {/* In a narrow pane the line's total stands at the end of this one. */}
      <span className={clsx(!wrap && "@max-[37rem]/order:basis-full @max-[37rem]/order:pr-23.5")}>
        {struck ? (
          <del className="decoration-ink-2 decoration-1">
            <span className="sr-only">Not </span>
            {number}
          </del>
        ) : (
          number
        )}{" "}
        <span className="text-ink-2">{item.brand}</span>
      </span>{" "}
      <span className="text-micro text-pretty text-ink-2">{item.description}</span>
    </span>
  );
}
