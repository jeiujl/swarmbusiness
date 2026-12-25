import type { Iso, PolicyDraft, PurchaseRequest, Vendor, VendorStatus, WorkspaceData } from "@/lib/types";
import { recordExport, setAgentFrozen } from "./changes";
import { CommandError } from "./errors";
import { buildUnseen } from "./growth";
import { publishPolicy } from "./policy";
import { submit } from "./requests";
import { approve, deny } from "./reviews";
import { addVendor, editVendorNote, setVendorStatus } from "./vendors";

export { CommandError, type CommandErrorCode } from "./errors";

/** Everything that can change a workspace. The browser stores and replays these, and the seed is a list of them. */
export type Command =
  | { type: "submit"; request: PurchaseRequest }
  | { type: "approve" | "deny"; requestId: string; reviewerId: string; note: string; at: Iso }
  | { type: "publishPolicy"; draft: PolicyDraft; note: string; reviewerId: string; at: Iso }
  | { type: "setVendorStatus"; vendorId: string; status: VendorStatus; note: string; reviewerId: string; at: Iso }
  | { type: "editVendorNote"; vendorId: string; riskNote: string; riskLevel: Vendor["riskLevel"]; reviewerId: string; at: Iso }
  | { type: "addVendor"; vendor: Vendor; reviewerId: string; at: Iso }
  | { type: "setAgentFrozen"; agentId: string; frozen: boolean; note: string; reviewerId: string; at: Iso }
  | { type: "recordExport"; label: string; reviewerId: string; at: Iso };

export type CommandOf<Type extends Command["type"]> = Extract<Command, { type: Type }>;

/**
 * Applies one change. Returns new data and never mutates its input. Throws a CommandError when the change is not
 * allowed. The clock moves first, so whatever the command records is dated by it and the audit log never runs backwards.
 */
export function applyCommand(data: WorkspaceData, command: Command): WorkspaceData {
  const at = command.type === "submit" ? command.request.submittedAt : command.at;
  if (!isUtcInstant(at)) {
    throw new CommandError("invalid", `"${at}" is not a valid time. Use UTC, like 2026-12-17T15:40:00.000Z.`);
  }
  const now: WorkspaceData = { ...data, clock: at > data.clock ? at : data.clock };

  switch (command.type) {
    case "submit":
      return submit(now, command.request);
    case "approve":
      return approve(now, command);
    case "deny":
      return deny(now, command);
    case "publishPolicy":
      return publishPolicy(now, command);
    case "setVendorStatus":
      return setVendorStatus(now, command);
    case "editVendorNote":
      return editVendorNote(now, command);
    case "addVendor":
      return addVendor(now, command);
    case "setAgentFrozen":
      return setAgentFrozen(now, command);
    case "recordExport":
      return recordExport(now, command);
    default:
      return refuseUnknown(command);
  }
}

/** The compiler knows every command, but a browser may have stored one under another release. */
function refuseUnknown(command: never): never {
  throw new CommandError("invalid", `SpendGuard has no command called "${(command as Command).type}".`);
}

/** The same as applying the commands one by one, for building a long history: it skips the copies nobody will see. */
export function applyCommands(data: WorkspaceData, commands: readonly Command[]): WorkspaceData {
  return buildUnseen(data, (own) => commands.reduce(applyCommand, own));
}

/** "REQ-1201": one more than the highest number used so far. */
export function nextRequestId(data: WorkspaceData): string {
  const highest = data.order.reduce((most, id) => Math.max(most, Number(/^REQ-(\d+)$/.exec(id)?.[1] ?? 0)), 1000);
  return `REQ-${highest + 1}`;
}

/** Instants are compared as text throughout, which only works when they are all written the same way. */
function isUtcInstant(value: string): boolean {
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString() === value;
}
