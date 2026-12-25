import { COMPANY } from "@/lib/data/company";
import { fromLocal } from "@/lib/time";
import type { AuditEvent, Iso, PolicyDraft, PurchaseRequest, WorkspaceData } from "@/lib/types";
import { applyCommand, type Command, CommandError } from "@/lib/workspace/commands";
import { createWorkspace } from "@/lib/workspace/create";
import { AGENTS, MARISOL, policyWith, request, REVIEWERS, rulesWith, VENDORS } from "../engine/support";

/** Monday, June 1, 2026, 8:00 AM ET: before anything has happened. */
export const OPENED = fromLocal("2026-06-01 08:00");

export function emptyWorkspace(): WorkspaceData {
  const policy = { ...policyWith(), version: 1, publishedAt: OPENED, note: "First policy." };
  return freeze(
    createWorkspace({
      company: COMPANY,
      reviewers: REVIEWERS,
      agents: AGENTS,
      vendors: VENDORS,
      policy,
      clock: OPENED,
    }),
  );
}

/** Applies commands in order. Every workspace on the way is frozen, so a command that mutates its input throws. */
export function run(data: WorkspaceData, ...commands: Command[]): WorkspaceData {
  return commands.reduce((current, command) => freeze(applyCommand(current, command)), data);
}

export function submit(overrides: Partial<PurchaseRequest> = {}): Extract<Command, { type: "submit" }> {
  return { type: "submit", request: request(overrides) };
}

export const approve = (
  requestId: string,
  at: Iso,
  reviewerId = MARISOL.id,
  note = "Agreed with the owner.",
): Command => ({
  type: "approve",
  requestId,
  reviewerId,
  note,
  at,
});

export const deny = (
  requestId: string,
  at: Iso,
  reviewerId = MARISOL.id,
  note = "Not needed this quarter.",
): Command => ({
  type: "deny",
  requestId,
  reviewerId,
  note,
  at,
});

export const publish = (
  rules: Parameters<typeof rulesWith>[0],
  at: Iso,
  overrides: Partial<PolicyDraft> = {},
  note = "Agreed at the monthly review.",
): Command => ({
  type: "publishPolicy",
  draft: { rules: rulesWith(rules), approvals: { secondApproverAboveCents: 10_000_00 }, ...overrides },
  note,
  reviewerId: "tobias-lindqvist",
  at,
});

export const lastEvent = (data: WorkspaceData): AuditEvent => data.audit[data.audit.length - 1];

/** The CommandError a change is refused with. */
export function refusal(data: WorkspaceData, command: Command): CommandError {
  const before = JSON.stringify(data);
  try {
    applyCommand(data, command);
  } catch (error) {
    if (!(error instanceof CommandError)) throw error;
    if (JSON.stringify(data) !== before) throw new Error("A refused command changed the workspace", { cause: error });
    return error;
  }
  throw new Error(`Expected ${command.type} to be refused`);
}

/** Freezes a value all the way down, so that anything that tries to change it throws. */
export function freeze<Value>(value: Value): Value {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) freeze(child);
  return value;
}
