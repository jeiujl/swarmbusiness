"use client";

import { useMemo } from "react";
import { useAsks } from "@/lib/asks";
import { askRecord, requestRecord } from "@/lib/export/report-gather";
import type { Records } from "@/lib/export/report-records";
import { useNow } from "@/lib/hooks";
import { useInbox } from "@/lib/inbox";
import { useBook, useDesk, useQuotes } from "@/lib/store";

const isKnown = <T>(record: T | null): record is T => record !== null;

/** What the reports are made of. Null until every request has been read, so no number is shown that will change. */
export function useRecords(): Records | null {
  const now = useNow();
  const quotes = useQuotes();
  const earlier = useDesk((s) => s.earlier);
  const inbox = useInbox();
  const { asks, done } = useAsks();
  const { customers } = useBook();
  return useMemo(() => {
    const requests = inbox.map(requestRecord);
    if (!now || !done || !requests.every(isKnown)) return null;
    return { quotes, earlier, requests, asks: asks.map(askRecord), accounts: customers };
  }, [now, quotes, earlier, inbox, asks, done, customers]);
}
