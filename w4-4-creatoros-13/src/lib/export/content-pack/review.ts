import { fillSlots, findSlots } from "@/lib/engine/text";
import type { DraftStatus } from "@/lib/engine/types";
import { DRAFT_LABEL } from "@/lib/skills/catalog";
import type { CreatorWorkspace } from "@/lib/workspace/types";

/** A draft the way the creator has left it. */
export interface Reviewed {
  /** Their edit if there is one, with their facts filled in. */
  text: string;
  status: DraftStatus;
  isEdited: boolean;
}

export interface Desk {
  workspace: CreatorWorkspace;
  /** Facts filled in, for copy that has no decision of its own. */
  fill: (text: string) => string;
  review: (id: string, text: string) => Reviewed;
}

/** One part of the pack, with what it still needs. */
export interface Section {
  title: string;
  body: string;
  /** Every draft in it as it will be read, to look for facts nobody has filled in. */
  drafted: string[];
  statuses: DraftStatus[];
  /** Several ways of doing one thing, so approving one of them settles it. */
  isChoice?: boolean;
}

export function openDesk(workspace: CreatorWorkspace): Desk {
  const { edits, slotValues, statuses } = workspace;
  const fill = (text: string) => fillSlots(text, slotValues);
  return {
    workspace,
    fill,
    review: (id, text) => ({ text: fill(edits[id] ?? text), status: statuses[id] ?? "draft", isEdited: edits[id] !== undefined }),
  };
}

/** "Fill in [app name] first" has done its job once the app has a name. */
export const isStillTrue = (note: string, { fill }: Desk) => fill(note) === note;

/** Goes on every single draft, so none of them can be mistaken for something that went out. */
export function stateOf({ status, isEdited }: Reviewed): string {
  return `${DRAFT_LABEL}. ${status === "approved" ? "Approved" : "Not approved yet"}${isEdited ? ", with your edits" : ""}.`;
}

export const isShown = ({ status }: Reviewed) => status !== "archived";

/** A part with nothing in it, said in a line. */
export function emptySection(title: string, line: string): Section {
  return { title, body: line, drafted: [], statuses: [] };
}

/** "[tool name]" to the parts of the pack that ask for it. */
export function openFacts(sections: readonly Section[]): Map<string, Set<string>> {
  const facts = new Map<string, Set<string>>();
  for (const { title, drafted } of sections) {
    for (const { label } of drafted.flatMap((text) => findSlots(text))) {
      const key = label.toLowerCase();
      facts.set(key, (facts.get(key) ?? new Set()).add(title));
    }
  }
  return facts;
}
