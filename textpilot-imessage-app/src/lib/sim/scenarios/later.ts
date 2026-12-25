import { sayAt } from "../clock";
import { ask, offer, say, setNudge } from "../kit";
import type { Said } from "../reply";
import { slug } from "../text";
import type { Ask, SimTime, Step, World } from "../types";
import { resolveMoment, timeOnly } from "../when";

/** Nobody has to decide now, so the question stays open. "Ask me tomorrow at 9" also puts a time on it. */
export function holdOn(w: World, a: Ask, s: Said, o: { about: string; line: string; until?: SimTime }, offers: string[]): Step[] {
  const when = /\b(?:ask|remind|text|tell|nudge|ping) me\b/.test(s.t) ? timeOnly(s.raw, w.now, "ask remind text tell nudge ping me again about it this that") : null;
  const at = when ? resolveMoment(when, w.now) : undefined;
  if (at === undefined || at <= w.now) return [say(o.line), ask(a, true), offer(...offers)];
  return [
    setNudge({ key: `r-${slug(o.about)}`, title: o.about, at, status: "scheduled" }),
    say(`Okay. I’ll ask you again ${sayAt(at, w.now)}.${o.until !== undefined && at > o.until ? " They may have given it away by then." : ""}`),
    ask(a, true),
    offer(...offers),
  ];
}
