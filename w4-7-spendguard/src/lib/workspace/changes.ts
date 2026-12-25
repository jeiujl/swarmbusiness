import type { WorkspaceData } from "@/lib/types";
import type { CommandOf } from "./commands";
import { CommandError, find, requireNote } from "./errors";
import { byPerson, findReviewer } from "./people";
import { record } from "./record";

/** Freezes or unfreezes an agent. What it already has waiting stays with the reviewers. */
export function setAgentFrozen(data: WorkspaceData, command: CommandOf<"setAgentFrozen">): WorkspaceData {
  const { agentId, frozen } = command;
  const reviewer = findReviewer(data, command.reviewerId);
  const agent = find(data.agents, agentId, "agent");
  if (agent.frozen === frozen) {
    throw new CommandError("conflict", `The ${agent.name} is ${frozen ? "already" : "not"} frozen.`);
  }
  const note = requireNote(command.note, `Add a note saying why you ${frozen ? "freeze" : "unfreeze"} the ${agent.name}.`);
  return record(
    { ...data, agents: { ...data.agents, [agentId]: { ...agent, frozen } } },
    {
      kind: frozen ? "agent.frozen" : "agent.unfrozen",
      actor: byPerson(reviewer),
      summary: `${reviewer.name} ${frozen ? "froze" : "unfroze"} the ${agent.name}.`,
      detail: note,
      agentId,
    },
  );
}

/** Notes that someone took a copy of the records. */
export function recordExport(data: WorkspaceData, command: CommandOf<"recordExport">): WorkspaceData {
  const reviewer = findReviewer(data, command.reviewerId);
  const label = command.label.trim();
  if (label === "") throw new CommandError("invalid", "Say what was exported.");
  return record(data, {
    kind: "export.created",
    actor: byPerson(reviewer),
    summary: `${reviewer.name} created an export: ${label}.`,
  });
}
