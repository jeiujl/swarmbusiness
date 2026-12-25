"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** What the broker typed on their briefs, kept in this browser. */
interface BriefFields {
  preparedBy: string;
  /** Keyed by storefront, so a brief never leaves with another recipient's name or note on it. */
  preparedFor: Record<string, string>;
  notes: Record<string, string>;
}

interface BriefState extends BriefFields {
  setPreparedBy: (name: string) => void;
  setPreparedFor: (vacancyId: string, name: string) => void;
  setNote: (vacancyId: string, note: string) => void;
}

/** Forgets the entry when the field is emptied. */
function write(
  entries: Record<string, string>,
  key: string,
  value: string,
): Record<string, string> {
  const { [key]: _replaced, ...others } = entries;
  return value === "" ? others : { ...others, [key]: value };
}

export const useBriefStore = create<BriefState>()(
  persist(
    (set) => ({
      preparedBy: "",
      preparedFor: {},
      notes: {},
      setPreparedBy: (preparedBy) => set({ preparedBy }),
      setPreparedFor: (vacancyId, name) =>
        set((state) => ({
          preparedFor: write(state.preparedFor, vacancyId, name),
        })),
      setNote: (vacancyId, note) =>
        set((state) => ({ notes: write(state.notes, vacancyId, note) })),
    }),
    {
      name: "citygap-brief",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      /* The server has no localStorage. `BriefScreen` rehydrates after the first paint. */
      skipHydration: true,
      partialize: ({ preparedBy, preparedFor, notes }): BriefFields => ({
        preparedBy,
        preparedFor,
        notes,
      }),
    },
  ),
);
