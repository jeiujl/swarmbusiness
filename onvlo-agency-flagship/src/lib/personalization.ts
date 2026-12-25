"use client";

import { useSyncExternalStore } from "react";
import { isDeskId, type DeskId } from "@/config/rate-card";

/**
 * Links made for one prospect: /?for=Harbour+Supply&desk=documents&jobs=900
 *
 * `for` names the company on the statement and the booking. `desk` picks the calculator's
 * starting desk; `jobs`, `minutes` and `salary` set its figures, so a prospect can send
 * their own numbers to a colleague. Read in the browser, so the pages themselves stay
 * static. The values follow the visitor between pages and last until the tab is closed.
 */
export interface Personalization {
  company: string | null;
  desk: DeskId | null;
  /** Jobs each month. */
  jobs: number | null;
  /** Minutes one job takes by hand. */
  minutes: number | null;
  /** Yearly salary of the person doing it now, in dollars. */
  salary: number | null;
}

const NOBODY: Personalization = {
  company: null,
  desk: null,
  jobs: null,
  minutes: null,
  salary: null,
};
const STORAGE_KEY = "onvlo-link";
const COMPANY = /^[\p{L}\p{N}][\p{L}\p{N}\p{M} &.,'’()+/-]{0,39}$/u;

function wholeNumber(text: string | null, max: number): number | null {
  if (text === null || !/^\d{1,7}$/.test(text)) return null;
  const value = Number(text);
  return value > 0 && value <= max ? value : null;
}

/** Everything in a link is untrusted, so anything that does not fit is dropped. */
export function parsePersonalization(search: string): Personalization {
  const params = new URLSearchParams(search);
  const company = (params.get("for") ?? "").replace(/\s+/g, " ").trim();
  const desk = params.get("desk");
  return {
    company: COMPANY.test(company) ? company : null,
    desk: isDeskId(desk) ? desk : null,
    jobs: wholeNumber(params.get("jobs"), 100_000),
    minutes: wholeNumber(params.get("minutes"), 600),
    salary: wholeNumber(params.get("salary"), 1_000_000),
  };
}

/** The query string for a link that opens the site with these figures filled in. */
export function personalizedSearch(values: Partial<Personalization>): string {
  const params = new URLSearchParams();
  if (values.company) params.set("for", values.company);
  if (values.desk) params.set("desk", values.desk);
  if (values.jobs) params.set("jobs", String(Math.round(values.jobs)));
  if (values.minutes) params.set("minutes", String(Math.round(values.minutes)));
  if (values.salary) params.set("salary", String(Math.round(values.salary)));
  const search = params.toString();
  return search ? `?${search}` : "";
}

let current: Personalization | null = null;
const listeners = new Set<() => void>();

function isEmpty(values: Personalization): boolean {
  return Object.values(values).every((value) => value === null);
}

function remember(values: Personalization) {
  try {
    if (isEmpty(values)) window.sessionStorage.removeItem(STORAGE_KEY);
    else window.sessionStorage.setItem(STORAGE_KEY, personalizedSearch(values));
  } catch {
    // Storage can be switched off. The values still last until the page is reloaded.
  }
}

function recall(): string {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function snapshot(): Personalization {
  if (current === null) {
    const link = parsePersonalization(window.location.search);
    // A link always wins over what the last one left behind.
    current = isEmpty(link) ? parsePersonalization(recall()) : link;
    if (!isEmpty(link)) remember(link);
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePersonalization(): Personalization {
  return useSyncExternalStore(subscribe, snapshot, () => NOBODY);
}

/**
 * Changes the values while the page is open, for a presenter naming the prospect live.
 * Values go through the same checks as a link. Pass null to clear one.
 */
export function updatePersonalization(patch: Partial<Personalization>): Personalization {
  current = parsePersonalization(personalizedSearch({ ...snapshot(), ...patch }));
  remember(current);
  listeners.forEach((listener) => listener());
  return current;
}
