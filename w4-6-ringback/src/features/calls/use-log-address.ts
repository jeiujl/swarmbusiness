"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  readCallFilters,
  readOpenCall,
  replaceCallFilters,
  type CallFilters,
} from "@/lib/call-filters";

/** Marks the history entry that opening a call made, so that closing the call can go back over it. */
const OPENED = "callOpened";

/** Typing reaches the address after a pause. Safari refuses a hundred changes in half a minute. */
const PAUSE_MS = 250;

const isOpened = () => {
  const state: unknown = window.history.state;
  return typeof state === "object" && state !== null && OPENED in state;
};

/** We write commas as they are and the router escapes them. This is how both compare. */
const plain = (search: string) => new URLSearchParams(search).toString();

/** Returns what the router will report back, or null when it has nothing to report. */
function writeAddress(search: string, how: "pushState" | "replaceState"): string | null {
  if (plain(search) === plain(window.location.search)) return null;
  const marker = how === "pushState" || isOpened() ? { [OPENED]: true } : null;
  try {
    window.history[how](marker, "", window.location.pathname + search + window.location.hash);
    return plain(search);
  } catch {
    // Too many changes in a row for this browser. The address falls behind, the screen does not.
    return null;
  }
}

interface Log {
  filters: CallFilters;
  openId: string | null;
  /** The search box is ahead of the address. */
  typing: boolean;
  /** What the router reported last. */
  seen: string;
  /** What this screen wrote and the router has not reported back yet, oldest first. */
  sent: readonly string[];
}

export interface LogAddress {
  filters: CallFilters;
  /** The call a link asked for or somebody opened. It may not exist. */
  openId: string | null;
  setQuery: (query: string) => void;
  setFilters: (filters: CallFilters) => void;
  openCall: (id: string) => void;
  closeCall: () => void;
}

/**
 * The filters and the open call, kept in the address so that a link shows what the sender saw. The
 * screen leads and the address follows a moment later; a link or the Back button wins over both. Needs a
 * Suspense boundary, because it reads the address.
 */
export function useLogAddress(): LogAddress {
  const params = useSearchParams();
  const said = params.toString();

  const [log, setLog] = useState<Log>(() => ({
    filters: readCallFilters(params),
    openId: readOpenCall(params),
    typing: false,
    seen: said,
    sent: [],
  }));

  if (said !== log.seen) {
    const echo = log.sent.indexOf(said);
    setLog(
      echo < 0
        ? {
            filters: readCallFilters(params),
            openId: readOpenCall(params),
            typing: false,
            seen: said,
            sent: [],
          }
        : { ...log, seen: said, sent: log.sent.slice(echo + 1) },
    );
  }

  const latest = useRef(log);
  useLayoutEffect(() => {
    latest.current = log;
  }, [log]);

  const show = useCallback((change: Partial<Pick<Log, "filters" | "openId">>) => {
    const { filters, openId } = { ...latest.current, ...change };
    const search = replaceCallFilters(window.location.search, filters, openId);
    const wrote = writeAddress(search, "replaceState");
    setLog((now) => ({
      ...now,
      filters,
      openId,
      typing: false,
      sent: wrote === null ? now.sent : [...now.sent, wrote],
    }));
  }, []);

  const { typing, filters } = log;
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => show({}), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [typing, filters, show]);

  const setQuery = useCallback((query: string) => {
    setLog((now) => ({ ...now, filters: { ...now.filters, query }, typing: true }));
  }, []);

  const setFilters = useCallback((next: CallFilters) => show({ filters: next }), [show]);

  /** The first call gets a history entry of its own, so the Back button of a phone closes it again. */
  const openCall = useCallback(
    (id: string) => {
      const { filters: current, openId } = latest.current;
      show({ openId });
      if (openId !== null) return show({ openId: id });
      const search = replaceCallFilters(window.location.search, current, id);
      const wrote = writeAddress(search, "pushState");
      setLog((now) => ({
        ...now,
        openId: id,
        sent: wrote === null ? now.sent : [...now.sent, wrote],
      }));
    },
    [show],
  );

  const closeCall = useCallback(() => {
    if (!isOpened()) return show({ openId: null });
    const { search } = window.location;
    const back = plain(replaceCallFilters(search, latest.current.filters, null));
    window.history.back();
    setLog((now) => ({ ...now, openId: null, sent: [...now.sent, back] }));
  }, [show]);

  return { filters, openId: log.openId, setQuery, setFilters, openCall, closeCall };
}
