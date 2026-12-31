import clsx from "clsx";
import { Ban, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Tooltip } from "@/components/ui";
import { BRANCHES } from "@/data/company";
import { count, percent, quantity, unitMoney } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import type { WorkingLine } from "@/lib/types";
import { priceDigits } from "./figure-columns";
import { atLines } from "./line-view";

/** The figures of a line, each with the detail behind it a hover away. */

const open = (line: WorkingLine, ...codes: string[]) =>
  line.issues.some((i) => i.severity === "stop" && codes.includes(i.code));

function Flagged({ tone, children }: { tone: "check" | "stop"; children: ReactNode }) {
  const Icon = tone === "stop" ? Ban : TriangleAlert;
  return (
    <span className={clsx("inline-flex items-baseline gap-1 font-medium", tone === "stop" ? "text-stop" : "text-check")}>
      <Icon aria-hidden="true" className="size-3 shrink-0 self-center" />
      {children}
    </span>
  );
}

/** The price of one, with room after it for the longest fraction on the order. */
export function UnitPrice({ price }: { price: number }) {
  const own = priceDigits(price);
  return (
    <span className="whitespace-nowrap" style={{ paddingRight: `calc((var(--price-digits, ${own}) - ${own}) * 1ch)` }}>
      {unitMoney(price)}
    </span>
  );
}

export function StockFigure({ line }: { line: WorkingLine }) {
  const { sku, stock, sourced } = line;
  if (!sku || !stock) return null;
  if (sourced) return <span className="text-ink-2">Special order</span>;
  const label = stockLabel(stock);
  const { taken } = stock;
  const byBranch =
    BRANCHES.map(({ id, city }) => `${city} ${count(sku.stock[id])}`).join(", ") +
    (taken ? `. ${atLines(taken.lines).replace(/^l/, "L")} ${taken.lines.length === 1 ? "takes" : "take"} ${quantity(taken.qty)} of them` : "");
  return (
    <Tooltip text={byBranch}>
      <span className="inline-block">
        {open(line, "short-stock", "late") ? (
          <Flagged tone="check">{label}</Flagged>
        ) : (
          <span className={stock.status === "in-stock" ? undefined : "text-ink-2"}>{label}</span>
        )}
      </span>
    </Tooltip>
  );
}

export function MarginFigure({ line }: { line: WorkingLine }) {
  const { price, marginPct } = line;
  if (!price) return null;
  const label = percent(marginPct);
  return (
    <Tooltip text={`Cost ${unitMoney(price.cost)}, floor ${percent(price.floorPct)}, target ${percent(price.targetPct)}`}>
      <span className="inline-block">
        {open(line, "below-cost", "below-floor") ? (
          <Flagged tone={marginPct < 0 ? "stop" : "check"}>{label}</Flagged>
        ) : (
          label
        )}
        <span className="sr-only"> margin</span>
      </span>
    </Tooltip>
  );
}
