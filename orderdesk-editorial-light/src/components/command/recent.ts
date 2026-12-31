"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { smallStorage } from "@/lib/saved";

/** What was picked in the palette lately, newest first, as "item:SQD-QO120". */

const KEPT = 6;

const useStore = create<{ picks: string[] }>()(
  persist(() => ({ picks: [] as string[] }), {
    name: "orderdesk-pro-recent",
    storage: createJSONStorage(() => smallStorage("localStorage")),
    merge: (stored, fresh) => {
      const { picks } = (stored ?? {}) as { picks?: unknown };
      return Array.isArray(picks) ? { picks: picks.filter((key) => typeof key === "string") } : fresh;
    },
  }),
);

export const useRecent = (): string[] => useStore((s) => s.picks);

export const rememberPick = (key: string) =>
  useStore.setState(({ picks }) => ({ picks: [key, ...picks.filter((k) => k !== key)].slice(0, KEPT) }));

export const forgetRecent = () => useStore.setState({ picks: [] });
