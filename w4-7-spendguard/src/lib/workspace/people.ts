import type { AuditDraft } from "@/lib/audit";
import type { Person, WorkspaceData } from "@/lib/types";
import { CommandError } from "./errors";

export function findReviewer(data: WorkspaceData, id: string): Person {
  const reviewer = data.reviewers.find((person) => person.id === id);
  if (!reviewer) throw new CommandError("not_found", `There is no reviewer "${id}" in this workspace.`);
  return reviewer;
}

/** A person as the audit log names them. */
export const byPerson = ({ name, title }: Person): AuditDraft["actor"] => ({ type: "person", name, title });
