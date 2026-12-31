import type {
  Channel,
  Readiness,
  StockCheck,
  SubstituteGrade,
  WorkingOrder,
} from "@/lib/types";
import { plural, quantity } from "@/lib/format";

/** One name per thing, so every screen, report and message uses the same words. */

/** Where an order stands, for lists: "Ready", "3 fixes", "2 lines to check", "1 to source". */
export function readinessLabel(readiness: Readiness): string {
  switch (readiness.kind) {
    case "ready":
      return "Ready";
    case "partial": {
      const { toAsk, lineIds } = readiness;
      if (toAsk === 0) return `${lineIds.length} to source`;
      return toAsk === lineIds.length ? `${toAsk} to ask about` : `${lineIds.length} lines open`;
    }
    case "fixes":
      return plural(readiness.count, "fix", "fixes");
    case "look":
      return `${plural(readiness.lineIds.length, "line")} to check`;
    case "waiting":
      return "Waiting on a manager";
    case "empty":
      return "Nothing to quote";
  }
}

/** The one button that moves an order forward. */
export function nextStepLabel(readiness: Readiness, order: WorkingOrder): string {
  switch (readiness.kind) {
    case "ready":
      return "Approve order";
    case "partial": {
      const [first, ...more] = readiness.lineIds;
      const at = order.lines.findIndex((l) => l.id === first);
      return `Approve without ${more.length > 0 ? `${more.length + 1} lines` : `line ${at + 1}`}`;
    }
    case "fixes":
      return `Accept ${plural(readiness.count, "fix", "fixes")}${readiness.waiting.length > 0 ? "" : " and approve"}`;
    case "look": {
      const at = order.lines.findIndex((l) => l.id === readiness.lineIds[0]);
      return `Check line ${at + 1}`;
    }
    case "waiting":
      return "Waiting on a manager";
    case "empty":
      return "Nothing to quote";
  }
}

/** Short enough for a table cell. The full sentence is in the line's issues. */
export function stockLabel(stock: StockCheck): string {
  switch (stock.status) {
    case "in-stock":
      return `${quantity(stock.onHand)} here`;
    case "transfer":
      return `${quantity(stock.network)} by transfer`;
    case "partial":
      return `${quantity(stock.short)} short`;
    case "backorder":
      return "Out";
  }
}

export const GRADE_LABEL: Record<SubstituteGrade, string> = {
  direct: "Direct replacement",
  equivalent: "Does the same job",
  upgrade: "Meets or beats it",
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  email: "Email",
  pdf: "PDF",
  text: "Text",
};

/** The usual reasons to sell under the floor, for picking instead of typing. */
export const ASK_REASONS = [
  "Matching another supplier's quote",
  "Large job, more to follow",
  "Keeping the account",
  "Old stock we want to move",
];
