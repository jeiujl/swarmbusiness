"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { FieldId, RoiInputs } from "@/lib/roi";
import { FIELD_IDS, type FromLink } from "@/lib/roi-fields";
import { deskAtMidnight } from "@/lib/roi-desk";
import { measureDesk, type DeskMeasure } from "@/lib/roi-measure";
import { defaultsFor, fromSample, STARTS, withEdits, type Defaults, type StartId } from "@/lib/roi-sources";
import { useNow } from "@/lib/hooks";
import { smallStorage } from "@/lib/saved";
import { useDesk, useQuotes } from "@/lib/store";

/**
 * The calculator's numbers. Only what the reader changed is kept, so a default
 * measured on this desk keeps up with the desk. Saved in this browser; the
 * address bar carries every number, for sending.
 */

/** Hours a quote takes today, to compare the desk with. It is in no sum of money. */
const HOURS_TODAY = 5;

interface Saved {
  start: StartId;
  edits: Partial<RoiInputs>;
  /** Whose business case it is. */
  company: string;
  hoursToday: number;
}

interface Calculator extends Saved {
  /** What was here before a link replaced it. */
  before: Saved | null;
}

const EMPTY: Saved = { start: "regional", edits: {}, company: "", hoursToday: HOURS_TODAY };

const saved = ({ start, edits, company, hoursToday }: Saved): Saved => ({ start, edits, company, hoursToday });

const KEY = "orderdesk-pro-roi";

const isEdit = ([id, value]: [string, unknown]): boolean => {
  if (id === "cautious") return typeof value === "boolean";
  if (id === "monthlyPrice" && value === null) return true;
  return (id === "monthlyPrice" || FIELD_IDS.some((known) => known === id)) && Number.isFinite(value);
};

/** What was saved may be damaged or older. The numbers that still make sense are kept. */
function usable(value: unknown): Saved {
  const { start, edits, company, hoursToday } = (value ?? {}) as Partial<Saved>;
  return {
    start: STARTS.find(({ id }) => id === start)?.id ?? EMPTY.start,
    edits: Object.fromEntries(Object.entries(edits ?? {}).filter(isEdit)),
    company: typeof company === "string" ? company : EMPTY.company,
    hoursToday: Number.isFinite(hoursToday) ? hoursToday! : EMPTY.hoursToday,
  };
}

export const useCalculator = create<Calculator>()(
  persist((): Calculator => ({ ...EMPTY, before: null }), {
    name: KEY,
    version: 1,
    storage: createJSONStorage(() => smallStorage("localStorage")),
    partialize: saved,
    merge: (stored, fresh) => ({ ...fresh, ...usable(stored) }),
  }),
);

const { setState: set, getState: get } = useCalculator;

/** This browser still has what was last in the calculator, be it nothing. False where storage is blocked or was cleared. */
export const remembers = () => Boolean(useCalculator.persist.getOptions().storage?.getItem(KEY));

export const editInputs = (edits: Partial<RoiInputs>) => set({ edits: { ...get().edits, ...edits } });

/** Back to our number for this field. */
export function clearInput(id: FieldId) {
  const edits = { ...get().edits };
  delete edits[id];
  set({ edits });
}

/** Another size of house. The price and the cautious setting are the reader's, so they stay. */
export function chooseStart(start: StartId) {
  const { monthlyPrice, cautious } = get().edits;
  set({
    start,
    edits: { ...(monthlyPrice ? { monthlyPrice } : {}), ...(cautious ? { cautious } : {}) },
  });
}

export const setCompany = (company: string) => set({ company });
export const setHoursToday = (hoursToday: number) => set({ hoursToday });

/**
 * Takes the numbers from a link. Fields that already say the same are left alone,
 * so reloading one's own page never turns a measured number into an entered one.
 */
export function openLink({ inputs: linked, company }: FromLink, inForce: RoiInputs) {
  const changes = Object.fromEntries(
    Object.entries(linked).filter(([id, value]) => inForce[id as keyof RoiInputs] !== value),
  );
  // A link without a price is a calculator without one.
  if (linked.monthlyPrice === undefined && inForce.monthlyPrice) changes.monthlyPrice = null;
  const state = get();
  if (Object.keys(changes).length === 0 && (!company || company === state.company)) return;
  const touched = Object.keys(state.edits).length > 0 || state.company !== "";
  set({
    edits: { ...state.edits, ...changes },
    company: company || state.company,
    before: touched ? saved(state) : null,
  });
}

/** Puts back what the link replaced. */
export function undoLink() {
  const { before } = get();
  if (before) set({ ...before, before: null });
}
export const keepLink = () => set({ before: null });

/** Everything as it was, for whoever changes the numbers for a while and hands them back. */
export const takeSnapshot = (): Saved => saved(get());
export const restoreSnapshot = (snapshot: Saved) => set({ ...snapshot, before: null });

/** Somebody has put numbers of their own in. */
export function isFilledIn(): boolean {
  const { start, edits, company } = get();
  return start !== EMPTY.start || company !== "" || Object.keys(edits).length > 0;
}

/** Puts the calculator back to its starting point, so one prospect's numbers are never shown to the next. */
export const resetCalculator = () => set({ ...EMPTY, before: null });

/** Makes a change. Gives the way back if something the reader entered went with it. */
export function dropping(change: () => void): (() => void) | null {
  const was = get();
  change();
  const now = get();
  const lost =
    (was.company !== "" && was.company !== now.company) ||
    Object.entries(was.edits).some(([id, value]) => now.edits[id as keyof RoiInputs] !== value);
  return lost ? () => set(was) : null;
}

export interface Roi extends Calculator {
  inputs: RoiInputs;
  defaults: Defaults;
  /** How many numbers still come from the made-up quotes of the sample company. */
  samples: number;
  isEdited: (id: FieldId) => boolean;
  /** Any field, or the size of house, is not where it started. */
  changed: boolean;
}

export function useRoi(): Roi {
  const state = useCalculator();
  const quotes = useQuotes();
  const filed = useDesk((s) => s.quotes);
  const renumbered = useDesk((s) => s.renumbered);
  const sample = filed.length < quotes.length;
  const now = useNow();
  const desk = useMemo(
    () => (now ? measureDesk(deskAtMidnight({ quotes, filed, renumbered }, now)) : null),
    [quotes, filed, renumbered, now],
  );
  const { start, edits } = state;
  return useMemo(() => {
    const defaults = defaultsFor(start, desk, sample);
    const isEdited = (id: FieldId) => edits[id] !== undefined;
    return {
      ...state,
      samples: fromSample(defaults.sources, isEdited),
      defaults,
      inputs: withEdits(defaults, edits),
      isEdited,
      changed: start !== EMPTY.start || FIELD_IDS.some((id) => edits[id] !== undefined),
    };
  }, [state, start, edits, desk, sample]);
}
