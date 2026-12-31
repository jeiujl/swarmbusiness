import { isPricedAbove } from "@/lib/order";
import { needsStandIn } from "@/lib/stock";
import type { EngineResult, StageId, StageReport, WorkingLine, WorkingOrder } from "@/lib/types";

const UNDER = ["below-floor", "below-cost", "awaiting-approval"];

const underFloor = ({ issues }: WorkingLine) => issues.find(({ code }) => UNDER.includes(code));

/**
 * What the steps have to say about an order as it stands. What was read and what
 * it was matched to stay as they were found. Stock, substitutes and margin follow
 * what people decide, so they never contradict the lines under them.
 */
export function stagesNow({ stages }: Pick<EngineResult, "stages">, { lines }: Pick<WorkingOrder, "lines">): StageReport[] {
  const live = lines.filter(({ sku, removed }) => sku && !removed);
  const ours = live.filter(({ sourced }) => !sourced);
  const wanting = ours.filter(({ substituted, stock }) => !substituted && needsStandIn(stock!));
  const under = live.flatMap((line) => underFloor(line) ?? []);
  const allowed = under.filter(({ severity }) => severity === "info").length;
  const above = live.filter(isPricedAbove).length;

  const some = (parts: [WorkingLine[], string][]) =>
    parts.filter(([found]) => found.length > 0).map(([found, words]) => `${found.length} ${words}`).join(", ");
  const everyOne = live.length === 2 ? "Both" : `All ${live.length}`;
  const now: Partial<Record<StageId, string>> = live.length === 0
    ? { stock: "Nothing to check", substitute: "None needed", margin: "Nothing to check" }
    : {
        stock:
          some([
            [ours.filter(({ stock }) => stock!.short > 0), "short"],
            [ours.filter(({ stock }) => stock!.status === "transfer"), "by transfer"],
            [live.filter(({ sourced }) => sourced), "special order"],
          ]) || `${live.length === 1 ? "It is" : everyOne} in stock at the branch`,
        substitute:
          some([
            [ours.filter(({ substituted }) => substituted), "used"],
            [wanting.filter(({ offer }) => offer), "offered"],
            [wanting.filter(({ offer }) => !offer), "without one"],
          ]) || "None needed",
        margin:
          [
            under.length > 0 && `${under.length} under the floor${allowed === 0 ? "" : allowed === under.length ? ", approved" : `, ${allowed} approved`}`,
            above > 0 && `${above} priced far above ours`,
          ]
            .filter(Boolean)
            .join(", ") || (live.length === 1 ? "It clears the floor" : `${everyOne} clear the floor`),
      };
  return stages.map((stage) => ({ ...stage, summary: now[stage.id] ?? stage.summary }));
}
