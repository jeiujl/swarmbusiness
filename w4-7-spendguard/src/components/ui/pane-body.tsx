"use client";

import { type ComponentProps, useRef } from "react";
import { cn } from "@/lib/cn";
import { useScrollFocus } from "./use-scroll-focus";

export interface PaneBodyProps extends Omit<ComponentProps<"div">, "ref"> {
  /** Set to false for a table or a list that runs to the edges. */
  padded?: boolean;
}

/**
 * What a pane holds. On a page set to `fill` it scrolls on its own from 1024px up. On any other page it does not, so a
 * table's head inside it sticks under the top bar.
 */
export function PaneBody({ padded = true, className, ...rest }: PaneBodyProps) {
  const body = useRef<HTMLDivElement>(null);
  const tabIndex = useScrollFocus(body);
  return (
    <div
      ref={body}
      tabIndex={tabIndex}
      className={cn(
        // Positioned, because the text for screen readers is too: otherwise that text would not scroll with the rest.
        "relative min-w-0 flex-1 focus-visible:-outline-offset-2 lg:group-data-fill/page:[--sticky-top:0px]",
        "lg:group-data-fill/page:min-h-0 lg:group-data-fill/page:overflow-y-auto",
        padded && "px-gutter py-4",
        className,
      )}
      {...rest}
    />
  );
}
