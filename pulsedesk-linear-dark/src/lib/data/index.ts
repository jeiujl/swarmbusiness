/** Sample data: five industries, each a folder of stories the engine plays for the current moment. */

import { VERTICAL_IDS, type VerticalConfig, type VerticalId, type Workspace } from "@/lib/types";
import type { Industry } from "./author";
import { autoBody } from "./auto-body";
import { build } from "./build";
import type { Booked } from "./calendar";
import { cleaning } from "./cleaning";
import { injuryLaw } from "./injury-law";
import { medspa } from "./medspa";
import { roofing } from "./roofing";

export const INDUSTRIES: Record<VerticalId, Industry> = {
  roofing,
  medspa,
  "injury-law": injuryLaw,
  "auto-body": autoBody,
  cleaning,
};

export const VERTICALS: Record<VerticalId, VerticalConfig> = {
  roofing: roofing.config,
  medspa: medspa.config,
  "injury-law": injuryLaw.config,
  "auto-body": autoBody.config,
  cleaning: cleaning.config,
};

export const VERTICAL_LIST: VerticalConfig[] = VERTICAL_IDS.map((id) => VERTICALS[id]);

export function isVerticalId(value: unknown): value is VerticalId {
  return VERTICAL_IDS.some((id) => id === value);
}

/**
 * Sample data for one industry, with every timestamp relative to `now`. `taken` are
 * visits that are on the calendar already, so nobody ends up in two places.
 */
export function buildWorkspace(
  id: VerticalId,
  now: number,
  taken?: readonly Booked[],
): Workspace {
  return build(INDUSTRIES[id], now, taken);
}
