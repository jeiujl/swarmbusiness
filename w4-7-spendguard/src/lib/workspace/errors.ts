export type CommandErrorCode = "not_found" | "not_waiting" | "note_required" | "same_reviewer" | "invalid" | "conflict";

/** Why a change was refused. The message is written for the person who tried it. */
export class CommandError extends Error {
  override readonly name = "CommandError";

  constructor(
    readonly code: CommandErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** The note, tidied. A decision or a change to the controls needs its reason on record, wherever it comes from. */
export function requireNote(note: string, message: string): string {
  const text = note.trim();
  if (text === "") throw new CommandError("note_required", message);
  return text;
}

/** The item with an id, or a CommandError that names it. */
export function find<Item>(items: Record<string, Item>, id: string, kind: string): Item {
  if (!Object.hasOwn(items, id)) throw new CommandError("not_found", `There is no ${kind} "${id}" in this workspace.`);
  return items[id];
}
