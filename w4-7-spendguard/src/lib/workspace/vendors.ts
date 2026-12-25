import type { Vendor, WorkspaceData } from "@/lib/types";
import type { CommandOf } from "./commands";
import { CommandError, find, requireNote } from "./errors";
import { byPerson, findReviewer } from "./people";
import { record } from "./record";
import { rescoreWaiting } from "./requests";
import { vendorListed, vendorPlace, vendorStatusChanged } from "./words";

/** Moves a vendor to or from a list, and scores its waiting purchases again. */
export function setVendorStatus(data: WorkspaceData, command: CommandOf<"setVendorStatus">): WorkspaceData {
  const { vendorId, status } = command;
  const reviewer = findReviewer(data, command.reviewerId);
  const vendor = find(data.vendors, vendorId, "vendor");
  if (vendor.status === status) throw new CommandError("conflict", `${vendor.name} is already ${vendorPlace(status)}.`);
  const note = requireNote(command.note, `Add a note saying why ${vendor.name} changes status.`);

  const next = replace(data, { ...vendor, status, statusChangedAt: data.clock, statusChangedBy: reviewer.name });
  const recorded = record(next, {
    kind: "vendor.status",
    actor: byPerson(reviewer),
    summary: `${reviewer.name} ${vendorStatusChanged(vendor, status)}.`,
    detail: note,
    vendorId,
  });
  return rescoreWaiting(recorded, `With ${vendor.name} ${vendorPlace(status)}`, (request) => request.vendorId === vendorId);
}

export function editVendorNote(data: WorkspaceData, command: CommandOf<"editVendorNote">): WorkspaceData {
  const { vendorId, riskLevel } = command;
  const riskNote = command.riskNote.trim();
  const reviewer = findReviewer(data, command.reviewerId);
  const vendor = find(data.vendors, vendorId, "vendor");
  if (vendor.riskNote === riskNote && vendor.riskLevel === riskLevel) {
    throw new CommandError("invalid", "Change the note or the risk level first.");
  }

  const level = vendor.riskLevel === riskLevel ? [] : [`Risk: ${riskLevel}, was ${vendor.riskLevel}.`];
  return record(replace(data, { ...vendor, riskNote, riskLevel }), {
    kind: "vendor.note",
    actor: byPerson(reviewer),
    summary: `${reviewer.name} updated the risk note for ${vendor.name}.`,
    detail: [...level, riskNote || "The note was cleared."].join("\n"),
    vendorId,
  });
}

/** Adds a vendor. Who added it, and when, comes from the command and not from the record itself. */
export function addVendor(data: WorkspaceData, command: CommandOf<"addVendor">): WorkspaceData {
  const { vendor } = command;
  const reviewer = findReviewer(data, command.reviewerId);
  assertListable(data, vendor);
  const added: Vendor = { ...vendor, name: vendor.name.trim(), statusChangedAt: data.clock, statusChangedBy: reviewer.name };
  return record(replace(data, added), {
    kind: "vendor.added",
    actor: byPerson(reviewer),
    summary: `${reviewer.name} ${vendorListed(added)}.`,
    detail: vendor.riskNote.trim() || null,
    vendorId: vendor.id,
  });
}

function assertListable(data: WorkspaceData, vendor: Vendor): void {
  if (vendor.id.trim() === "") throw new CommandError("invalid", "The vendor needs an id.");
  if (vendor.name.trim() === "") throw new CommandError("invalid", "Enter the vendor's name.");
  if (Object.hasOwn(data.vendors, vendor.id)) {
    throw new CommandError("conflict", `There is already a vendor with the id "${vendor.id}".`);
  }
  const sameName = Object.values(data.vendors).find((item) => item.name.toLowerCase() === vendor.name.trim().toLowerCase());
  if (sameName) throw new CommandError("conflict", `${sameName.name} is already listed as a vendor.`);
  const { lowCents, highCents } = vendor.typicalPrice;
  if (!(Number.isSafeInteger(lowCents) && Number.isSafeInteger(highCents) && lowCents >= 0 && lowCents <= highCents)) {
    throw new CommandError("invalid", "The usual price has to run from a lower to a higher amount.");
  }
}

const replace = (data: WorkspaceData, vendor: Vendor): WorkspaceData => ({
  ...data,
  vendors: { ...data.vendors, [vendor.id]: vendor },
});
