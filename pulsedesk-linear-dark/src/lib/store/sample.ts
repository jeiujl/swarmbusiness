import { VERTICALS, buildWorkspace } from "@/lib/data";
import type { Booked } from "@/lib/data/calendar";
import { emptyBoard } from "@/lib/store/board";
import type { VerticalId, Workspace } from "@/lib/types";

/** The untouched data a workspace started from. */
export interface Sample {
  /** Null when there was none, as after an import from another program. */
  madeAt: number | null;
  data: Workspace;
}

/**
 * Every workspace carries the sample it grew out of, so what people changed can always
 * be told apart from it, even after an Undo has put back an older one. A spread copies
 * a symbol along, and JSON leaves it out.
 */
const SAMPLE = Symbol("sample");
type Grown = Workspace & { [SAMPLE]?: Sample };

export function graft(workspace: Workspace, sample: Sample): Workspace {
  const grown: Grown = { ...workspace, [SAMPLE]: sample };
  return grown;
}

/** Fresh sample data for one industry, worked around the visits in `taken`. */
export function plant(id: VerticalId, now: number, taken?: readonly Booked[]): Workspace {
  const data = buildWorkspace(id, now, taken);
  return graft(data, { madeAt: now, data });
}

/** An industry with nobody in it, for data that brings its own people. */
export function plantNothing(id: VerticalId): Workspace {
  const data: Workspace = {
    leads: {},
    board: emptyBoard(),
    events: {},
    appointments: [],
    quotes: [],
    sequences: [],
    roi: { ...VERTICALS[id].roiDefaults },
  };
  return graft(data, { madeAt: null, data });
}

export function sampleOf(id: VerticalId, workspace: Grown): Sample {
  return workspace[SAMPLE] ?? sampleOf(id, plantNothing(id));
}
