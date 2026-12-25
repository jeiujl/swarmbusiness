"use client";

import { SITE } from "@/content/site";
import { useSim } from "@/lib/sim/store";
import { summarize } from "@/lib/sim/summary";
import type { World } from "@/lib/sim/types";
import { Fresh } from "./cards/parts";

/** The end of the conversation in one line, the way the list in Messages shows it. */
function lastLine(w: World): { id: string; text: string } | null {
  const m = w.messages.findLast((x) => x.kind !== "marker");
  if (!m || !w.turn) return null;
  if (m.kind === "text") return { id: m.id, text: m.text };
  if (m.kind === "photo") return { id: m.id, text: m.from === "me" ? "You sent a photo" : "Sent you a photo" };
  const { label, title } = summarize(m.card, w.now);
  return { id: m.id, text: `${label}: ${title}` };
}

/** What was said last, or that something is being said now. */
export function Said({ hint }: { hint?: string }) {
  const typing = useSim((s) => s.typing);
  const id = useSim((s) => lastLine(s.world)?.id);
  const text = useSim((s) => lastLine(s.world)?.text) ?? hint;
  return (
    <Fresh on={typing ? "typing" : id} className="phone-said">
      {typing ? (
        <span className="phone-said-dots" role="img" aria-label={`${SITE.name} is typing`}>
          <i />
          <i />
          <i />
        </span>
      ) : (
        <span className="phone-said-line" data-hint={id === undefined || undefined}>
          {text}
        </span>
      )}
    </Fresh>
  );
}
