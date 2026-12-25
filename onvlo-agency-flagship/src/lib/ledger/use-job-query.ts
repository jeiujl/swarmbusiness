"use client";

import { useSyncExternalStore } from "react";
import { everyJob, jobQueryKeys, jobQueryParams, parseJobQuery, type JobQuery } from "./query";

/**
 * The filters on the page being looked at, kept in its address. Reloading, going back and
 * sending someone the link all keep the view. Pages are prerendered with no filters on, and
 * the address is read once the page is running.
 */
interface View {
  path: string;
  query: JobQuery;
}

let view: View | null = null;
let writing: number | undefined;
const listeners = new Set<() => void>();

function announce() {
  listeners.forEach((listener) => listener());
}

function read(): View {
  const path = window.location.pathname;
  if (view === null || view.path !== path) {
    view = { path, query: parseJobQuery(new URLSearchParams(window.location.search)) };
  }
  return view;
}

function reread() {
  view = null;
  announce();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("popstate", reread);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("popstate", reread);
  };
}

/* Browsers limit how often an address may change, so typing writes it once per pause. */
function writeAddress() {
  window.clearTimeout(writing);
  writing = window.setTimeout(() => {
    if (view === null || view.path !== window.location.pathname) return;
    const params = new URLSearchParams(window.location.search);
    for (const key of jobQueryKeys) params.delete(key);
    jobQueryParams(view.query).forEach((value, key) => params.set(key, value));
    const search = params.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${view.path}${search ? `?${search}` : ""}${window.location.hash}`,
    );
  }, 180);
}

export function useJobQuery(): JobQuery {
  return useSyncExternalStore(
    subscribe,
    () => read().query,
    () => everyJob,
  );
}

/** Changes some of the filters. */
export function updateJobQuery(patch: Partial<JobQuery>) {
  const { path, query } = read();
  view = { path, query: { ...query, ...patch } };
  announce();
  writeAddress();
}

/** Clears search and filters, and keeps the sorting. */
export function clearJobQuery() {
  const { query } = read();
  updateJobQuery({ ...everyJob, sort: query.sort, direction: query.direction });
}
