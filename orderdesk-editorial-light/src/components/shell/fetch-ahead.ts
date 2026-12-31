"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { nextQuoteId } from "@/lib/desk";
import { hasRoomToFetch } from "@/lib/offline";
import { useDesk } from "@/lib/store";

/** Long enough after a page for whoever came with something to do to have started on it. */
const WAIT_MS = 2000;

/** Calls back once nothing else is going on. Returns how to call it off. */
function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(run);
    return () => cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(run);
  return () => window.clearTimeout(handle);
}

/**
 * Mounted once, by the shell. Fetches what the end of an order needs, the code
 * that makes files and the page of the next quote, so it also works when the
 * network goes in the middle of one.
 */
export function FetchAhead() {
  const router = useRouter();
  const next = useDesk(({ quotes, renumbered }) => nextQuoteId([...quotes.map(({ id }) => id), ...Object.keys(renumbered)]));
  useEffect(() => {
    let cancel = () => {};
    const timer = window.setTimeout(() => {
      cancel = whenIdle(() => {
        if (!hasRoomToFetch()) return;
        for (const path of [`/quotes/${next}`, "/connections"]) router.prefetch(path, { kind: "full" });
        // It is not missed when it fails: the same is fetched again when it is needed.
        void import("@/lib/export/ahead").then(({ fetchExports }) => fetchExports()).catch(() => {});
      });
    }, WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      cancel();
    };
  }, [router, next]);
  return null;
}
