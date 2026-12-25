"use client";

import { type KeyboardEvent, useRef, useState } from "react";

/**
 * One tab stop for a whole row of marks. Arrow keys move between them, Home and End
 * jump to the ends. `ids` is the order the arrows follow.
 */
export function useRoving(ids: string[]) {
  const nodes = useRef(new Map<string, HTMLElement>());
  const [last, setLast] = useState<string | null>(null);
  const stop = last !== null && ids.includes(last) ? last : ids[0];

  return {
    onKeyDown(event: KeyboardEvent) {
      const index = ids.indexOf(stop);
      const next: Record<string, number> = {
        ArrowRight: index + 1,
        ArrowUp: index + 1,
        ArrowLeft: index - 1,
        ArrowDown: index - 1,
        Home: 0,
        End: ids.length - 1,
      };
      const id = ids[next[event.key]];
      if (!(event.key in next) || event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      if (id) nodes.current.get(id)?.focus();
    },
    /** Spread on each mark. */
    itemProps: (id: string) => ({
      tabIndex: id === stop ? 0 : -1,
      ref: (node: HTMLElement | null) => {
        if (node) nodes.current.set(id, node);
        else nodes.current.delete(id);
      },
      onFocusCapture: () => setLast(id),
    }),
  };
}
