import { createContext, useContext, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Whether the card has been patched since it arrived. What appears after that is news. */
export const Patched = createContext(false);

/** How many times this has changed since it was first shown. */
export function useTurns(value: unknown) {
  const [seen, setSeen] = useState({ value, turns: 0 });
  if (seen.value !== value) setSeen({ value, turns: seen.turns + 1 });
  return seen.turns;
}

/** True for something that wasn't there when the card arrived. */
export function useLate() {
  const patched = useContext(Patched);
  const [late] = useState(patched);
  return late;
}

/**
 * Words that can change while the card stays put. The old ones leave as the new
 * ones arrive. `on` is what they say: nothing moves unless that changes.
 */
export function Fresh({ on, className, children }: { on: string | number; className?: string; children: ReactNode }) {
  const late = useLate();
  const [seen, setSeen] = useState<{ on: string | number; children: ReactNode; was: ReactNode; turns: number }>({ on, children, was: null, turns: 0 });
  if (seen.on !== on) setSeen({ on, children, was: seen.children, turns: seen.turns + 1 });
  return (
    <span className={cn("phone-fresh", className)}>
      {seen.was && (
        <span key={`was-${seen.turns}`} className="phone-fresh-was" aria-hidden="true" onAnimationEnd={() => setSeen((s) => ({ ...s, was: null }))}>
          {seen.was}
        </span>
      )}
      <span key={seen.turns} className="phone-fresh-now" data-new={late || seen.turns > 0 || undefined}>
        {children}
      </span>
    </span>
  );
}

/** Where things stand. good: it happened. wait: it hasn't yet. off: it won't. */
export type Standing = { tone: "good" | "wait" | "off"; mark: ReactNode; text: string };

/** The last line of a card, if there is something to wait for or be sure of. */
export function Foot({ tone, mark, text }: Standing) {
  return (
    <p className="phone-card-foot">
      <Fresh on={text}>
        <span className="phone-standing" data-tone={tone}>
          {mark}
          {text}
        </span>
      </Fresh>
    </p>
  );
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

/** The grey circle with initials that Contacts uses when there's no photo. */
export function Face({ name, size = 24 }: { name: string; size?: number }) {
  return (
    <span className="phone-face" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
