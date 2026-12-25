import type { Trade } from "@/lib/sim/understand/types";
import type { VerticalId } from "@/lib/types";
import { autoBody } from "./auto-body";
import { cleaning } from "./cleaning";
import { injuryLaw } from "./injury-law";
import { medspa } from "./medspa";
import { roofing } from "./roofing";

export const TRADES: Readonly<Record<VerticalId, Trade>> = {
  roofing,
  medspa,
  "injury-law": injuryLaw,
  "auto-body": autoBody,
  cleaning,
};
