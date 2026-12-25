import clsx from "clsx";
import { Tooltip } from "@/components/ui";
import type { Sku } from "@/lib/types";

type Named = Pick<Sku, "mpn" | "brand" | "description">;

/** Part number, maker, description, in the order a counter person says them. */
export function ItemName({
  item,
  struck = false,
  wrap = false,
  className,
}: {
  item: Named;
  /** Something else is about to take its place. */
  struck?: boolean;
  /** Long descriptions take a second line instead of being cut. */
  wrap?: boolean;
  className?: string;
}) {
  const number = <span className="font-semibold wrap-anywhere">{item.mpn}</span>;
  return (
    <span className={clsx("min-w-0", wrap ? "block" : "@max-[37rem]/order:block flex items-baseline", className)}>
      <span className={clsx("shrink-0", !wrap && "max-w-full")}>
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
      <Tooltip text={item.description}>
        <span
          className={clsx(
            "text-micro text-ink-2",
            wrap ? "" : "min-w-0 @min-[37rem]/order:ml-2 @min-[37rem]/order:truncate @max-[37rem]/order:line-clamp-2",
          )}
        >
          {item.description}
        </span>
      </Tooltip>
    </span>
  );
}
