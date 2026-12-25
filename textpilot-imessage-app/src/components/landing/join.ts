import { create } from "zustand";
import type { PlanId } from "@/content/pricing";
import { arrivedFrom } from "@/lib/share/referral";

/*
 * Joining the waitlist. The hero, the pricing panel, the closing section and
 * the bar all show the same sign-up, so there is one of it.
 */

export type JoinSource = "hero" | "waitlist";
export type Billing = "monthly" | "yearly";

type Status =
  | "idle"
  | "sending"
  /** On the list. */
  | "saved"
  /** The site has no list connected, so nothing was kept. */
  | "demo"
  | "invalid"
  | "offline"
  | "too-many"
  | "failed";

type JoinState = {
  status: Status;
  /** The last address sent, so a failed try doesn't have to be typed again. */
  email: string;
  /** Which form it was sent from, and so which one should show what went wrong. */
  source: JoinSource;
  plan: PlanId | null;
  billing: Billing;
  choose: (plan: PlanId | null, billing?: Billing) => void;
  submit: (source: JoinSource, form: FormData) => Promise<void>;
};

/** Catches slips early. The server has the last word. */
const looksRight = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

export const useJoin = create<JoinState>()((set, get) => ({
  status: "idle",
  email: "",
  source: "hero",
  plan: null,
  billing: "yearly",

  choose: (plan, billing) => set((s) => ({ plan, billing: billing ?? s.billing })),

  submit: async (source, form) => {
    if (get().status === "sending") return;
    const email = String(form.get("email") ?? "").trim();
    set({ email, source, status: looksRight(email) ? "sending" : "invalid" });
    if (get().status === "invalid") return;

    const { plan, billing } = get();
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          source: plan ? "pricing" : source,
          ref: arrivedFrom() ?? undefined,
          plan: plan ?? undefined,
          billing: plan ? billing : undefined,
          website: String(form.get("website") ?? "") || undefined,
        }),
      });
      if (!res.ok) return set({ status: res.status === 400 ? "invalid" : res.status === 429 ? "too-many" : "failed" });
      const { stored } = (await res.json()) as { stored: boolean };
      set({ status: stored ? "saved" : "demo" });
    } catch {
      set({ status: navigator.onLine ? "failed" : "offline" });
    }
  },
}));

/** There is an answer, and it isn't a problem to fix. */
export const settled = (status: Status) => status === "saved" || status === "demo";

/** What went wrong and what to do about it. */
export const PROBLEM: Partial<Record<Status, string>> = {
  invalid: "That doesn’t look like an email address. It should be something like you@example.com.",
  offline: "You’re offline, so that didn’t go through. Try again when you’re back.",
  "too-many": "That’s a lot of tries. Give it a few minutes, then try again.",
  failed: "That didn’t go through, so nothing was saved. Try again in a minute.",
};
