"use client";

import { createContext, useContext, useDeferredValue, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { scenariosFor } from "@/data/scenarios";
import { buildRun } from "@/lib/engine";
import { callsInRange, lastDays } from "@/lib/metrics";
import { callsUnder } from "@/lib/settings-effects";
import { changedSections, restoreSection, type SettingsSection } from "@/lib/settings-edit";
import type { DayKey, ResolvedCall, Scenario, Shop, ShopSettings, SimRun } from "@/lib/types";
import {
  getDefaultSettings,
  resetSettings,
  updateSettings,
  useActiveShop,
  useCalls,
  useDemoDay,
  useJobs,
  useSettings,
} from "@/store";
import { SECTION_COPY } from "./sections";

/** One of the shop's scripted calls, played through with the settings on screen. */
export interface DemoCall {
  scenario: Scenario;
  run: SimRun;
}

interface Desk {
  shop: Shop;
  today: DayKey;
  settings: ShopSettings;
  /** How the shop started out. */
  original: ShopSettings;
  changed: readonly SettingsSection[];
  /** The last 30 days of calls, under the settings on screen. */
  month: ResolvedCall[];
  /** The same calls with one section the way it started out, to compare against. */
  monthBefore: (section: SettingsSection) => ResolvedCall[];
  /** A moment behind while somebody types, so the box they type in never waits for it. */
  demoCalls: readonly DemoCall[];
  /** Goes up by one with every change that was stored. */
  saves: number;
  change: (update: (current: ShopSettings) => ShopSettings) => void;
  restore: (section: SettingsSection) => void;
  restoreAll: () => void;
}

const DeskContext = createContext<Desk | null>(null);

export function useDesk(): Desk {
  const desk = useContext(DeskContext);
  if (!desk) throw new Error("useDesk belongs inside a DeskProvider.");
  return desk;
}

/** Everything the sections share. Render it only once the browser's own settings are known. */
export function DeskProvider({ children }: { children: ReactNode }) {
  const shop = useActiveShop();
  const settings = useSettings();
  const calls = useCalls();
  const jobs = useJobs();
  const today = useDemoDay();
  const [saves, setSaves] = useState(0);

  const scene = useDeferredValue(useMemo(() => ({ shop, settings, jobs }), [shop, settings, jobs]));
  const demoCalls = useMemo(
    () =>
      scenariosFor(scene.shop, today).map((scenario) => ({
        scenario,
        run: buildRun({ scenario, demoDay: today, ...scene }),
      })),
    [scene, today],
  );

  const desk = useMemo((): Desk => {
    const original = getDefaultSettings(shop.id);
    const range = lastDays(30, today);
    const change: Desk["change"] = (update) => {
      updateSettings(shop.id, update);
      setSaves((count) => count + 1);
    };
    return {
      shop,
      today,
      settings,
      original,
      changed: changedSections(settings, original),
      month: callsInRange(calls, range),
      monthBefore: (section) =>
        callsUnder(restoreSection(settings, original, section), shop, { calls, jobs }, range),
      demoCalls,
      saves,
      change,
      restore: (section) => {
        change((current) => restoreSection(current, original, section));
        toast(`${SECTION_COPY[section].title} restored`, {
          // Only this section goes back, so whatever was changed since stays.
          undo: () => change((current) => restoreSection(current, settings, section)),
        });
      },
      restoreAll: () => {
        resetSettings(shop.id);
        setSaves((count) => count + 1);
        toast("Settings restored");
      },
    };
  }, [shop, settings, calls, jobs, today, demoCalls, saves]);

  return <DeskContext value={desk}>{children}</DeskContext>;
}
