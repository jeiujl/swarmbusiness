"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import { decodeQuery, encodeQuery, type LeadQuery } from "@/lib/query";

const listeners = new Set<() => void>();

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  window.addEventListener("popstate", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("popstate", notify);
  };
}

function setUrlQuery(query: LeadQuery): void {
  const params = encodeQuery(query).toString();
  window.history.replaceState(null, "", params ? `?${params}` : window.location.pathname);
  listeners.forEach((notify) => notify());
}

/**
 * The list's search, filter and order, kept in the address bar. Coming back from a
 * contact finds the list as it was left, and a copied link shows the same people.
 */
export function useUrlQuery(): [query: LeadQuery, setQuery: (query: LeadQuery) => void] {
  useSearchParams(); // Renders again when a link to this page changes the address.
  const address = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
  const query = useMemo(() => decodeQuery(new URLSearchParams(address)).query, [address]);
  return [query, setUrlQuery];
}
