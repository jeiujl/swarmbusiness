"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ERP_DATE_FORMATS, ERP_DELIMITERS, ERP_LAYOUTS, type ErpLayout } from "@/lib/export/erp";
import { isErpField } from "@/lib/export/erp-fields";
import { smallStorage } from "@/lib/saved";

/** ERP layouts people made themselves, and which one they used last. Kept in this browser. */

interface Layouts {
  saved: ErpLayout[];
  lastUsed: string;
  /** Changes nobody has saved yet, by the id of the layout they were made to. */
  drafts: Record<string, ErpLayout>;
  /** Saves a layout, new or known, and makes it the one in use. Its draft is done with. */
  save: (layout: ErpLayout) => void;
  remove: (id: string) => void;
  use: (id: string) => void;
  draft: (layout: ErpLayout) => void;
  discard: (id: string) => void;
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
    columns.every((column) => column && (column.field === "fixed" || isErpField(column.field)))
  );
}

const without = (drafts: Layouts["drafts"], id: string): Layouts["drafts"] =>
  Object.fromEntries(Object.entries(drafts).filter(([key]) => key !== id));

const FRESH = { saved: [], lastUsed: ERP_LAYOUTS[0].id, drafts: {} };

export const useErpLayouts = create<Layouts>()(
  persist(
    (set, get) => ({
      ...FRESH,
      save: (layout) => {
        const { saved, drafts } = get();
        const known = saved.some((other) => other.id === layout.id);
        set({
          saved: known ? saved.map((other) => (other.id === layout.id ? layout : other)) : [...saved, layout],
          lastUsed: layout.id,
          drafts: without(drafts, layout.id),
        });
      },
      remove: (id) => {
        const { saved, lastUsed, drafts } = get();
        set({
          saved: saved.filter((layout) => layout.id !== id),
          lastUsed: lastUsed === id ? ERP_LAYOUTS[0].id : lastUsed,
          drafts: without(drafts, id),
        });
      },
      use: (lastUsed) => set({ lastUsed }),
      draft: (layout) => set(({ drafts }) => ({ drafts: { ...drafts, [layout.id]: layout } })),
      discard: (id) => set(({ drafts }) => ({ drafts: without(drafts, id) })),
    }),
    {
      name: "orderdesk-erp-layouts",
      version: 1,
      storage: createJSONStorage(() => smallStorage("localStorage")),
      partialize: ({ saved, lastUsed, drafts }) => ({ saved, lastUsed, drafts }),
      merge: (stored, fresh) => {
        const { saved, lastUsed, drafts } = (stored ?? {}) as Partial<Layouts>;
        return {
          ...fresh,
          saved: Array.isArray(saved) ? saved.filter(readable) : [],
          lastUsed: typeof lastUsed === "string" ? lastUsed : fresh.lastUsed,
          drafts: Object.fromEntries(Object.entries(drafts ?? {}).filter(([, layout]) => readable(layout))),
        };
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

/** Back to the layouts OrderDesk came with, for starting the demo over. */
export const forgetLayouts = () => useErpLayouts.setState(FRESH);
