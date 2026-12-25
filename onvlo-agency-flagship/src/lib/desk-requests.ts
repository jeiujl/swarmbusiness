"use client";

import { useEffect, useRef } from "react";

/**
 * Lets something outside a demo drive it. A shortcut, a link or a presenter asks for a
 * sample by its id, and the demo loads it and, if asked, runs it.
 */
export interface DeskRequest {
  desk: "leads" | "documents";
  /** The id of one of that desk's samples. */
  sample: string;
  /** Press the button too, instead of only filling in the sample. */
  run?: boolean;
}

type Handler = (request: DeskRequest) => void;

const handlers = new Map<DeskRequest["desk"], Set<Handler>>();

/** Returns false when that demo is not on the page, so the caller can go there first. */
export function requestDesk(request: DeskRequest): boolean {
  const listening = handlers.get(request.desk);
  if (!listening || listening.size === 0) return false;
  listening.forEach((handler) => handler(request));
  return true;
}

/** Each demo calls this once with the handler that loads a sample. */
export function useDeskRequests(desk: DeskRequest["desk"], handler: Handler) {
  const latest = useRef(handler);

  useEffect(() => {
    latest.current = handler;
  }, [handler]);

  useEffect(() => {
    const listen: Handler = (request) => latest.current(request);
    const listening = handlers.get(desk) ?? new Set<Handler>();
    handlers.set(desk, listening);
    listening.add(listen);
    return () => {
      listening.delete(listen);
    };
  }, [desk]);
}
