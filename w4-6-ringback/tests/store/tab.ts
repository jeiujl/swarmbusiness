import { vi } from "vitest";
import { scenariosFor } from "@/data/scenarios";
import { SHOPS } from "@/data/shops";
import { buildRun } from "@/lib/engine";
import type { Shop } from "@/lib/types";
import type * as Store from "@/store";

export type Tab = typeof Store;

export const STORAGE_KEY = "ringback:v1";
export const [NORTHLINE, SUMMIT, REDCEDAR] = SHOPS as [Shop, Shop, Shop];

/** Wednesday to Thursday, and a Friday whose demo day lasts through the weekend. */
export const WEDNESDAY = "2026-12-23";
export const THURSDAY = "2026-12-24";

/**
 * The app as a freshly opened tab sees it. Module state starts over, localStorage carries on. Tabs
 * that are already open stay open.
 */
export async function openTab(day = WEDNESDAY, clock = "10:00:00"): Promise<Tab> {
  setNow(day, clock);
  vi.resetModules();
  return import("@/store");
}

/** Moves the computer's clock. Timers keep running as usual. */
export function setNow(day: string, clock = "10:00:00"): void {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${day}T${clock}`) });
}

/** What the simulator hands over when `scenarioId` has played to the end in this tab. */
export function finishedRun(tab: Tab, shop: Shop, scenarioId: string): Store.SimRecord {
  const demoDay = tab.demoDay();
  const scenario = scenariosFor(shop, demoDay).find(({ id }) => id === scenarioId);
  if (!scenario) throw new Error(`${shop.shortName} has no scenario called ${scenarioId}.`);
  const settings = tab.getSettings(shop.id);
  const { jobs } = tab.getActivity(shop.id);
  const { call, job } = buildRun({ scenario, shop, settings, demoDay, jobs });
  return { call, job };
}

/** Everything in storage, read the way a browser hands it back. */
export function stored(): { version: number; state: Record<string, unknown> } {
  const text = window.localStorage.getItem(STORAGE_KEY);
  if (text === null) throw new Error("Nothing was saved.");
  return JSON.parse(text) as { version: number; state: Record<string, unknown> };
}

export function store(state: unknown, version = 1): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version }));
}

/** Browsers tell the other tabs when one of them saves. This tells all of them. */
export function announceSave(key: string | null = STORAGE_KEY): void {
  window.dispatchEvent(new StorageEvent("storage", { key }));
}
