import { Ban, Check, Hand, type LucideIcon } from "lucide-react";
import type { Decision } from "@/lib/types";

/** How each decision looks everywhere: its own icon shape as well as its color, so neither carries it alone. */
export interface DecisionLook {
  icon: LucideIcon;
  /** Status color for text and icons. */
  text: string;
  /** Status color for the lines around a stamp. */
  frame: string;
  /** Status color for marks drawn in SVG. */
  fill: string;
}

export const DECISION_LOOK: Record<Decision, DecisionLook> = {
  APPROVE: { icon: Check, text: "text-approve-ink", frame: "border-approve outline-approve", fill: "fill-approve" },
  REVIEW: { icon: Hand, text: "text-review-ink", frame: "border-review outline-review", fill: "fill-review" },
  DENY: { icon: Ban, text: "text-deny-ink", frame: "border-deny outline-deny", fill: "fill-deny" },
};
