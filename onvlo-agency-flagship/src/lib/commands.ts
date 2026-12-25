"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Everything the command palette can do and every shortcut the site answers to, in one
 * list. Whatever is on screen adds its own commands while it is on screen, so a command is
 * never offered where it cannot work.
 */
export interface Command {
  /** Unique across the site: "queue.approve". */
  id: string;
  /** What it does, as an instruction: "Approve this job". */
  label: string;
  group: CommandGroup;
  /** Other words people might type to find it. */
  keywords?: string;
  /**
   * The shortcut. A single key ("a", "?", "enter"), keys held together ("mod+k", where mod
   * is Command on a Mac and Control elsewhere), or keys in turn ("g s").
   */
  keys?: string;
  /** Leave it out of the palette, for keys that only move the selection. */
  hidden?: boolean;
  run: () => void | Promise<void>;
}

export const commandGroups = ["This page", "Go to", "Try it", "Download", "Present"] as const;
export type CommandGroup = (typeof commandGroups)[number];

const sources = new Map<symbol, readonly Command[]>();
const listeners = new Set<() => void>();
const none: readonly Command[] = [];
let everything: readonly Command[] = none;

function publish() {
  everything = [...sources.values()].flat();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Offers these commands while the component is mounted. Pass a memoised list. */
export function useCommands(commands: readonly Command[]) {
  useEffect(() => {
    const source = Symbol("commands");
    sources.set(source, commands);
    publish();
    return () => {
      sources.delete(source);
      publish();
    };
  }, [commands]);
}

/** Every command on offer right now. */
export function useCommandList(): readonly Command[] {
  return useSyncExternalStore(
    subscribe,
    () => everything,
    () => none,
  );
}
