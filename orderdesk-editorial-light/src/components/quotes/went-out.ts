import { toast } from "@/components/ui";
import { focusSoon } from "@/components/workbench/bench";
import { nameOnPaper } from "@/lib/export/ship-to";
import { allQuotes, useDesk } from "@/lib/store";
import { quoteStatus } from "@/lib/quotes";
import type { Quote } from "@/lib/types";
import { markSent } from "./actions";

/** The browser's own save window takes the focus for a moment. Nobody sends a mail in that time. */
const AWAY_MS = 2000;

/** The button for the email goes with it, so on the workbench the keyboard goes to what the bar says now. */
export function sent(quote: Quote) {
  markSent([quote]);
  focusSoon("[data-filed]");
}

let watching: AbortController | null = null;

/**
 * A draft is sent from somebody's own mail, and we never hear of it. So once
 * they have been away and are back in this tab, this asks. Once, and only while
 * the quote still counts as not sent. onAsk runs just before.
 */
export function askWhenBack({ id }: Quote, onAsk: () => void) {
  watching?.abort();
  const { signal } = (watching = new AbortController());
  let left: number | null = null;

  const leave = () => (left ??= performance.now());
  const back = () => {
    if (left === null || document.visibilityState === "hidden") return;
    const away = performance.now() - left;
    left = null;
    if (away < AWAY_MS) return;
    watching?.abort();
    const quote = allQuotes(useDesk.getState()).find((other) => other.id === id);
    if (!quote || quoteStatus(quote, new Date()) !== "open") return;
    onAsk();
    toast({
      title: "Did it go out?",
      body: `Quote ${id} for ${nameOnPaper(quote)}`,
      tone: "neutral",
      action: { label: "Mark as sent", run: () => sent(quote) },
      other: "Not yet",
    });
  };

  window.addEventListener("blur", leave, { signal });
  window.addEventListener("focus", back, { signal });
  document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? leave() : back()), { signal });
}
