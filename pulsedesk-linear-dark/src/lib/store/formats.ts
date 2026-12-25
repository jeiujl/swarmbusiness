/** The two shapes data leaves the app in: what this browser keeps, and files people save. */

import { VERTICALS, isVerticalId } from "@/lib/data";
import { isChanges, isObject, problemWith } from "@/lib/store/checks";
import { type Changes, changesIn } from "@/lib/store/changes";
import { replay } from "@/lib/store/replay";
import { graft, plant, plantNothing, sampleOf } from "@/lib/store/sample";
import { type Prospect, VERTICAL_IDS, type VerticalId, type Workspace } from "@/lib/types";

/** 1 kept whole workspaces, which were stale a day later. 2 keeps only what people changed. */
const VERSION = 2;

type ByIndustry<T> = Partial<Record<VerticalId, T>>;

export const EMPTY_PROSPECT: Prospect = {
  business: "",
  contact: "",
  city: "",
  callerName: "",
  callerCompany: "",
};

function parse(json: string | null): unknown {
  try {
    return JSON.parse(json ?? "null");
  } catch {
    return undefined;
  }
}

/** Takes the words and leaves anything else. */
function prospectFrom(value: unknown): Prospect {
  const given = isObject(value) ? value : {};
  const fields = Object.entries(EMPTY_PROSPECT).map(([key, empty]) => [
    key,
    typeof given[key] === "string" ? given[key] : empty,
  ]);
  return Object.fromEntries(fields) as Prospect;
}

/** Null when the changes no longer make sense. Nothing in a file or a save may crash the app. */
export function bringUpToDate(id: VerticalId, changes: Changes, now: number): Workspace | null {
  try {
    const workspace = replay(id, changes, now);
    return problemWith(id, workspace) === null ? workspace : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* What this browser keeps                                             */
/* ------------------------------------------------------------------ */

export interface Saved {
  verticalId: VerticalId;
  prospect: Prospect;
  /** Only the industries somebody changed. */
  workspaces: ByIndustry<Changes>;
}

export function writeSaved(saved: Saved): string {
  return JSON.stringify({ state: saved, version: VERSION });
}

/** Never fails. What cannot be used is left out, and sample data takes its place. */
export function readSaved(json: string | null): Saved {
  const file = parse(json);
  const { state, version } = isObject(file) ? file : {};
  const { verticalId, prospect, workspaces } = isObject(state) ? state : {};
  const saved: Saved = {
    verticalId: isVerticalId(verticalId) ? verticalId : VERTICAL_IDS[0],
    prospect: prospectFrom(prospect),
    workspaces: {},
  };
  if (version !== VERSION || !isObject(workspaces)) return saved;
  for (const id of VERTICAL_IDS) {
    const changes = workspaces[id];
    if (isChanges(changes)) saved.workspaces[id] = changes;
  }
  return saved;
}

/* ------------------------------------------------------------------ */
/* Files people save                                                   */
/* ------------------------------------------------------------------ */

/** Every industry in full, so other programs can read it too. */
interface ExportFile {
  app: "pulsedesk";
  version: number;
  exportedAt: number;
  /** When the sample data under each industry was made, so that an import can be kept fresh. */
  sampledAt: ByIndustry<number>;
  verticalId: VerticalId;
  prospect: Prospect;
  workspaces: ByIndustry<Workspace>;
}

interface Contents {
  verticalId: VerticalId;
  prospect: Prospect;
  workspaces: ByIndustry<Workspace>;
}

export function writeExport({ verticalId, prospect, workspaces }: Contents, now: number): string {
  const sampledAt: ExportFile["sampledAt"] = {};
  for (const id of VERTICAL_IDS) {
    const madeAt = workspaces[id] && sampleOf(id, workspaces[id]).madeAt;
    if (madeAt) sampledAt[id] = madeAt;
  }
  const file: ExportFile = {
    app: "pulsedesk",
    version: VERSION,
    exportedAt: now,
    sampledAt,
    verticalId,
    prospect,
    workspaces,
  };
  return JSON.stringify(file, null, 2);
}

/** Opens a file somebody picked, with its times brought up to `now`. */
export function readExport(
  json: string,
  now: number,
): ({ ok: true } & Contents) | { ok: false; error: string } {
  const fail = (error: string) => ({ ok: false as const, error });
  const file = parse(json);
  if (file === undefined) return fail("Its contents are not readable. Pick a file PulseDesk exported.");
  if (!isObject(file) || file.app !== "pulsedesk" || !isObject(file.workspaces)) {
    return fail("That file is not a PulseDesk export.");
  }
  if (typeof file.version === "number" && file.version > VERSION) {
    return fail("That file comes from a newer version of PulseDesk.");
  }
  const sampledAt = isObject(file.sampledAt) ? file.sampledAt : {};
  const workspaces: ByIndustry<Workspace> = {};
  for (const [id, value] of Object.entries(file.workspaces)) {
    if (!isVerticalId(id)) return fail(`That file has an industry this app does not have: ${id}.`);
    const problem = problemWith(id, value);
    const workspace =
      problem === null
        ? openWorkspace(id, value as Workspace, Number(sampledAt[id]), Number(file.exportedAt), now)
        : null;
    if (!workspace) {
      const where = problem ? `${problem.slice(1)} is missing or wrong` : "its dates make no sense";
      return fail(`That file is damaged. In ${VERTICALS[id].label}, ${where}.`);
    }
    workspaces[id] = workspace;
  }
  const [first] = VERTICAL_IDS.filter((id) => workspaces[id]);
  if (!first) return fail("There is no workspace in that file.");
  return {
    ok: true,
    verticalId:
      isVerticalId(file.verticalId) && workspaces[file.verticalId] ? file.verticalId : first,
    prospect: prospectFrom(file.prospect),
    workspaces,
  };
}

function openWorkspace(
  id: VerticalId,
  workspace: Workspace,
  sampledAt: number,
  exportedAt: number,
  now: number,
): Workspace | null {
  const contacts = Object.values(workspace.leads);
  const latest = Math.max(...contacts.map((lead) => lead.lastActivityAt));
  const asOf = exportedAt || (Number.isFinite(latest) ? latest : now);
  const base = (sampledAt && sampleUnder(id, workspace, sampledAt)) || plantNothing(id);
  const changes = changesIn(id, graft(workspace, sampleOf(id, base)), asOf);
  return changes ? bringUpToDate(id, changes, now) : plant(id, now);
}

/** The sample the file was made from, unless this app or this time zone makes another one. */
function sampleUnder(id: VerticalId, workspace: Workspace, madeAt: number): Workspace | null {
  const added = workspace.appointments.filter((visit) => !visit.id.startsWith(id));
  const sample = plant(id, madeAt, added);
  const isIt = Object.values(sample.leads).every(
    (lead) => workspace.leads[lead.id]?.createdAt === lead.createdAt,
  );
  return isIt ? sample : null;
}
