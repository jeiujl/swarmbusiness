import { createContext, useContext, useState, type ReactElement, type ReactNode } from "react";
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
 * Something that can be swapped while the card stays put. The old one leaves as
 * the new one arrives. `on` is what makes it different: nothing moves until that changes.
 */
export function Fresh({ on, right, className, children }: { on: unknown; right?: boolean; className?: string; children: ReactNode }) {
  const late = useLate();
  const [seen, setSeen] = useState<{ on: unknown; children: ReactNode; was: ReactNode; turns: number }>({ on, children, was: null, turns: 0 });
  if (seen.on !== on) setSeen({ on, children, was: seen.children, turns: seen.turns + 1 });
  return (
    <span className={cn("phone-fresh", className)} data-right={right || undefined}>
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

/** "7:30 PM" in pieces: 7, a colon, 30, a space, PM. */
const pieces = (line: string): string[] => line.match(/\d+|[^\s\d]+|\s+/g) ?? [];

/** What two lines share at either end, and what is different in between. */
function compare(was: string, now: string, right: boolean) {
  const [a, b] = [pieces(was), pieces(now)];
  const least = Math.min(a.length, b.length);
  let start = 0;
  while (start < least && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < least - start && a.at(-1 - end) === b.at(-1 - end)) end += 1;
  const between = (all: string[]) => all.slice(start, all.length - end).join("");
  // If it gets longer or shorter, only the end it is set against can stay where it is.
  if (between(a).length !== between(b).length) {
    if (right) start = 0;
    else end = 0;
  }
  return { head: b.slice(0, start).join(""), was: between(a), now: between(b), rest: b.slice(b.length - end).join("") };
}

/** A line that can change. Only the part that is different moves, the way iOS turns over a number. */
export function Words({ children: line, right = false }: { children: string; right?: boolean }) {
  const [seen, setSeen] = useState<{ line: string; turns: number; change?: ReturnType<typeof compare> }>({ line, turns: 0 });
  if (seen.line !== line) setSeen({ line, turns: seen.turns + 1, change: compare(seen.line, line, right) });
  const { change, turns } = seen;
  if (!change) return line;
  return (
    <>
      {change.head}
      <span key={turns} className="phone-fresh" data-right={right || undefined}>
        <span className="phone-fresh-was" aria-hidden="true">
          {change.was}
        </span>
        {/* Once it has turned over it is one plain line again. */}
        <span className="phone-fresh-now" data-new="" onAnimationEnd={() => setSeen((s) => ({ ...s, change: undefined }))}>
          {change.now}
        </span>
      </span>
      {change.rest}
    </>
  );
}

/** Where things stand. good: it happened. wait: it hasn't yet. off: it won't. */
export type Standing = { tone: "good" | "wait" | "off"; mark: ReactElement; text: string };

/** The last line of a card, if there is something to wait for or be sure of. */
export function Foot({ tone, mark, text }: Standing) {
  return (
    <p className="phone-card-foot">
      <Fresh on={mark.type}>
        <span className="phone-standing" data-tone={tone}>
          {mark}
          <span>
            <Words>{text}</Words>
          </span>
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
