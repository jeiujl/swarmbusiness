import { useEffect } from "react";
import type { ComponentType } from "react";
import { create } from "zustand";

/*
 * Every action a person can take by name or by key, from any part of the site.
 * Features register their own commands; the palette, the shortcut listener and
 * the shortcut sheet all read this one list.
 */

export type CommandGroup = "Try" | "Go to" | "Do" | "Export" | "Present" | "Logbook";

export type Command = {
  id: string;
  /** A verb and an object, as it should read in the palette: "Export this month as PDF". */
  title: string;
  group: CommandGroup;
  /** Other words people might type for it. */
  keywords?: string[];
  /**
   * "mod+k" (⌘ on a Mac, Ctrl elsewhere), "shift+p", "?", or a sequence: "g l"
   * is G and then L. Single keys never fire while someone is typing.
   */
  keys?: string;
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  /** Left out while this returns false. */
  when?: () => boolean;
  run: () => void | Promise<void>;
};

type CommandState = {
  commands: Command[];
  /** Adds commands and returns a function that takes them away again. A repeated id replaces the earlier one. */
  register: (commands: Command[]) => () => void;
};

export const useCommands = create<CommandState>()((set) => ({
  commands: [],
  register(added) {
    const ids = new Set(added.map((c) => c.id));
    set((s) => ({ commands: [...s.commands.filter((c) => !ids.has(c.id)), ...added] }));
    return () => set((s) => ({ commands: s.commands.filter((c) => !added.includes(c)) }));
  },
}));

export const registerCommands = (commands: Command[]) => useCommands.getState().register(commands);

/** Commands that exist while a component is mounted. Pass a stable array. */
export function useRegisterCommands(commands: Command[]) {
  useEffect(() => registerCommands(commands), [commands]);
}
