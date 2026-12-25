"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ERP_DATE_FORMATS, ERP_DELIMITERS, ERP_LAYOUTS, type ErpLayout } from "@/lib/export/erp";
import { isErpField } from "@/lib/export/erp-fields";

/** ERP layouts people made themselves, and which one they used last. Kept in this browser. */

interface Layouts {
  saved: ErpLayout[];
  lastUsed: string;
  save: (layout: ErpLayout) => void;
  remove: (id: string) => void;
  use: (id: string) => void;
}

/** What is stored may come from an older version. Anything that no longer makes sense is left out. */
export function readable(layout: unknown): layout is ErpLayout {
  const { id, label, columns, dates, delimiter } = (layout ?? {}) as Partial<ErpLayout>;
  return (
    typeof id === "string" &&
    typeof label === "string" &&
    ERP_DATE_FORMATS.some((format) => format === dates) &&
    ERP_DELIMITERS.some(({ value }) => value === delimiter) &&
    Array.isArray(columns) &&
    columns.every(({ field }) => field === "fixed" || isErpField(field))
  );
}

export const useErpLayouts = create<Layouts>()(
  persist(
    (set, get) => ({
      saved: [],
      lastUsed: ERP_LAYOUTS[0].id,
      save: (layout) => {
        const { saved } = get();
        const known = saved.some((other) => other.id === layout.id);
        set({
          saved: known ? saved.map((other) => (other.id === layout.id ? layout : other)) : [...saved, layout],
          lastUsed: layout.id,
        });
      },
      remove: (id) => {
        const { saved, lastUsed } = get();
        set({
          saved: saved.filter((layout) => layout.id !== id),
          lastUsed: lastUsed === id ? ERP_LAYOUTS[0].id : lastUsed,
        });
      },
      use: (lastUsed) => set({ lastUsed }),
    }),
    {
      name: "orderdesk-erp-layouts",
      version: 1,
      storage: createJSONStorage(() => window.localStorage),
      partialize: ({ saved, lastUsed }) => ({ saved, lastUsed }),
      merge: (stored, fresh) => {
        const { saved = [], lastUsed = fresh.lastUsed } = (stored ?? {}) as Partial<Layouts>;
        return { ...fresh, saved: saved.filter(readable), lastUsed };
      },
    },
  ),
);

/** The layout with this id, or the one used last, or the first. */
export function erpLayout(id?: string): ErpLayout {
  const { saved, lastUsed } = useErpLayouts.getState();
  const all = [...ERP_LAYOUTS, ...saved];
  return all.find((layout) => layout.id === (id ?? lastUsed)) ?? ERP_LAYOUTS[0];
}
