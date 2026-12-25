import { VERTICAL_IDS, type VerticalConfig, type VerticalId, type Workspace } from "@/lib/types";
import { STUB_VERTICALS, buildStubWorkspace } from "./stub";

export const VERTICALS: Record<VerticalId, VerticalConfig> = STUB_VERTICALS;

export const VERTICAL_LIST: VerticalConfig[] = VERTICAL_IDS.map((id) => VERTICALS[id]);

export function isVerticalId(value: unknown): value is VerticalId {
  return VERTICAL_IDS.some((id) => id === value);
}

/** Sample data for one industry, with every timestamp relative to `now`. */
export function buildWorkspace(id: VerticalId, now: number): Workspace {
  return buildStubWorkspace(VERTICALS[id], now);
}
