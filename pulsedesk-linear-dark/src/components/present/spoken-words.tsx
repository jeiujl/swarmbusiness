import type { ComponentProps } from "react";
import type { TrackBeat } from "@/lib/present";
import { cn } from "@/lib/utils";

const INK = { said: "text-ink-3", now: "text-ink", ahead: "text-ink-2" } as const;

function lineState(line: number, current: number | null): keyof typeof INK {
  // Keeping quiet comes after the first line and before the rest.
  if (current === null) return line === 0 ? "said" : "ahead";
  if (line === current) return "now";
  return line < current ? "said" : "ahead";
}

/** Marks the place, like a finger on the page. */
export function PlaceMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("absolute top-[0.3em] bottom-[0.3em] left-0 w-0.75 bg-ink", className)} />
  );
}

/**
 * The words of one beat, one breath per line. `current` is the line to say now, or
 * null to say nothing. Only the ink changes, so the lines never move under the eye.
 */
export function SpokenWords({
  beat,
  current,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  beat: TrackBeat;
  current: number | null;
}) {
  return (
    <div className={cn("font-medium text-pretty", className)} {...props}>
      {beat.say.map((line, i) => {
        const state = lineState(i, current);
        return (
          <p
            key={i}
            aria-current={state === "now" ? "true" : undefined}
            className={cn("relative pl-3.5 transition-colors duration-160", INK[state])}
          >
            {state === "now" && <PlaceMark />}
            {line}
          </p>
        );
      })}
    </div>
  );
}
