import type { LedgerEntry } from "../entry";
import { DEV_INFRA } from "./dev-infra";
import { FLEET_OPS } from "./fleet-ops";
import { LEARNING } from "./learning";
import { MARKETING_OPS } from "./marketing-ops";
import { OFFICE_OPS } from "./office-ops";
import { PROCUREMENT } from "./procurement";
import { RECRUITING } from "./recruiting";
import { RESEARCH } from "./research";
import { SUPPORT_OPS } from "./support-ops";
import { TRAVEL } from "./travel";

/** Everything Marrowby's agents asked to buy from July 1 to December 17, 2026, 10:31 AM, in the order they asked. */
export const LEDGER: readonly LedgerEntry[] = [
  ...PROCUREMENT,
  ...MARKETING_OPS,
  ...DEV_INFRA,
  ...OFFICE_OPS,
  ...SUPPORT_OPS,
  ...RECRUITING,
  ...TRAVEL,
  ...RESEARCH,
  ...FLEET_OPS,
  ...LEARNING,
].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
