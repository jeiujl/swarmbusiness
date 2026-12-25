"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useId } from "react";
import { create } from "zustand";

/** A command contributed by whichever page is on screen. */
export interface PaletteCommand {
  id: string;
  /** Starts with a verb: "Move to Booked". */
  title: string;
  /** Heading it is listed under. Defaults to "On this page". */
  group?: string;
  keywords?: string[];
  /** Same syntax as useHotkeys: "e", "g p", "mod+enter". Display only. */
  shortcut?: string;
  icon?: LucideIcon;
  run: () => void;
}

interface RegistryState {
  byOwner: Record<string, PaletteCommand[]>;
  register: (owner: string, commands: PaletteCommand[]) => void;
  unregister: (owner: string) => void;
}

export const usePaletteRegistry = create<RegistryState>()((set) => ({
  byOwner: {},
  register: (owner, commands) =>
    set((state) => ({ byOwner: { ...state.byOwner, [owner]: commands } })),
  unregister: (owner) =>
    set((state) => {
      const byOwner = { ...state.byOwner };
      delete byOwner[owner];
      return { byOwner };
    }),
}));

/**
 * Adds commands to Cmd+K while the calling component is mounted.
 * Pass a memoised array: a new array each render re-registers each render.
 */
export function usePaletteCommands(commands: PaletteCommand[]): void {
  const owner = useId();
  const register = usePaletteRegistry((state) => state.register);
  const unregister = usePaletteRegistry((state) => state.unregister);
  useEffect(() => {
    register(owner, commands);
    return () => unregister(owner);
  }, [owner, commands, register, unregister]);
}
