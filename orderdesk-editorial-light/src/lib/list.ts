"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCommands, type Command } from "@/lib/commands";

/**
 * Keyboard for a list, the same on every screen: j and k move, Enter opens, x
 * selects, Shift extends, Shift+A takes everything shown, Esc lets go.
 *
 * The row the keyboard is on is the one whose main link or button has focus, so
 * screen readers, Tab and Enter all agree with what is highlighted. Put
 * itemProps(id) on that link or button.
 */

export interface ListOptions {
  /** Ids in the order they are shown. Memoize it. */
  ids: string[];
  /** What the rows are, for the shortcut sheet: "requests". */
  noun: string;
  /** Leave out where a row holds everything there is, such as a box to tick. */
  open?: (id: string) => void;
  /** Leave out selecting where there is nothing to do with a selection. */
  selectable?: boolean;
  /** Brings a row that is not rendered yet into view, for lists that only draw what is visible. */
  reveal?: (index: number) => void;
  /** A name for this list. Coming back to it, the keyboard carries on from the row it was last on. */
  remember?: string;
}

const lastAt = new Map<string, string>();

export interface ListKeys {
  /** The row the keyboard is on. */
  at: string | null;
  /** Selected rows, in the order they are shown. Rows that a filter hides are not in it. */
  selected: string[];
  isSelected: (id: string) => boolean;
  /** For the row's main link or button. */
  itemProps: (id: string) => { "data-list-item": string; onFocus: () => void };
  /** For a row's checkbox. Shift and click takes everything in between. */
  toggle: (id: string, event?: { shiftKey: boolean }) => void;
  selectAll: () => void;
  clear: () => void;
  /** Puts the keyboard on a row, after a dialog about it for example. Nothing when it is not in the list. */
  goTo: (id: string) => void;
}

interface Picked {
  ids: ReadonlySet<string>;
  /** Where a Shift range starts. */
  from: string | null;
}

const NOTHING: Picked = { ids: new Set(), from: null };

const elementFor = (id: string | undefined) =>
  id === undefined
    ? null
    : document.querySelector<HTMLElement>(`[data-list-item="${CSS.escape(id)}"]`);

/** Puts the keyboard on a row, and brings all of the row into view: the browser does so only for the link in it. */
function land(element: HTMLElement | null) {
  element?.focus();
  element?.closest("tr, li")?.scrollIntoView({ block: "nearest" });
}

export function useListKeys({
  ids,
  noun,
  open,
  selectable = true,
  reveal,
  remember,
}: ListOptions): ListKeys {
  const [at, setAt] = useState<string | null>(() => (remember && lastAt.get(remember)) || null);
  const [picked, setPicked] = useState(NOTHING);

  const selected = useMemo(() => ids.filter((id) => picked.ids.has(id)), [ids, picked]);
  const isSelected = useCallback((id: string) => picked.ids.has(id), [picked]);

  const focus = useCallback(
    (index: number) => {
      const id = ids[index];
      if (id === undefined) return;
      setAt(id);
      const element = elementFor(id);
      if (element) return land(element);
      reveal?.(index);
      requestAnimationFrame(() => requestAnimationFrame(() => land(elementFor(id))));
    },
    [ids, reveal],
  );

  const toggle = useCallback(
    (id: string, event?: { shiftKey: boolean }) =>
      setPicked(({ ids: before, from }) => {
        const start = event?.shiftKey && from !== null ? ids.indexOf(from) : -1;
        const end = ids.indexOf(id);
        const touched =
          start < 0 ? [id] : ids.slice(Math.min(start, end), Math.max(start, end) + 1);
        const next = new Set(before);
        const on = !before.has(id);
        for (const each of touched) {
          if (on) next.add(each);
          else next.delete(each);
        }
        return { ids: next, from: id };
      }),
    [ids],
  );

  const selectAll = useCallback(
    () => setPicked((before) => ({ ...before, ids: new Set([...before.ids, ...ids]) })),
    [ids],
  );
  const clear = useCallback(() => setPicked(NOTHING), []);

  const here = at === null ? -1 : ids.indexOf(at);
  const commands = useMemo((): Command[] => {
    const move = (by: number) =>
      focus(here < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, here + by)));
    const extend = (by: number) => {
      const [now, to] = [ids[here], ids[here + by]];
      if (now === undefined || to === undefined) return;
      setPicked(({ ids: before }) => {
        const next = new Set(before);
        // Turning back takes the last one off again.
        if (before.has(now) && before.has(to)) next.delete(now);
        else next.add(now).add(to);
        return { ids: next, from: to };
      });
      focus(here + by);
    };
    const step = (id: string, label: string, keys: string, run: () => void): Command => ({
      id: `list.${id}`,
      label,
      group: "This list",
      keys,
      unlisted: true,
      run,
    });
    // Until a row has the keyboard, the arrow keys go on scrolling the page.
    const arrow = (key: string) => (here < 0 ? undefined : [key]);

    const moving: Command[] = [
      { ...step("next", "Next row", "j", () => move(1)), also: arrow("arrowdown") },
      { ...step("previous", "Previous row", "k", () => move(-1)), also: arrow("arrowup") },
      ...(open ? [step("open", "Open it", "enter", () => at && open(at))] : []),
    ];
    if (!selectable) return moving;
    return [
      ...moving,
      step("select", "Select it, or let it go", "x", () => at && toggle(at)),
      {
        ...step("extend-next", "Select the next one too", "shift+j", () => extend(1)),
        also: arrow("shift+arrowdown"),
      },
      {
        ...step("extend-previous", "Select the previous one too", "shift+k", () => extend(-1)),
        also: arrow("shift+arrowup"),
      },
      step("select-all", `Select all ${noun} shown`, "shift+a", selectAll),
      ...(selected.length > 0 ? [step("clear", "Clear the selection", "escape", clear)] : []),
    ];
  }, [ids, here, at, noun, selectable, selected.length, focus, open, toggle, selectAll, clear]);
  useCommands(commands);

  useEffect(() => {
    if (remember && at !== null) lastAt.set(remember, at);
  }, [remember, at]);

  // When the row the keyboard was on leaves the list, carry on from the one that took its place.
  const lastIndex = useRef(-1);
  useEffect(() => {
    if (here >= 0) lastIndex.current = here;
    else if (at !== null && ids.length > 0 && document.activeElement === document.body) {
      land(elementFor(ids[Math.min(lastIndex.current, ids.length - 1)]));
    }
  }, [ids, here, at]);

  const itemProps = useCallback(
    (id: string) => ({ "data-list-item": id, onFocus: () => setAt(id) }),
    [],
  );
  const goTo = useCallback((id: string) => focus(ids.indexOf(id)), [ids, focus]);

  return { at: here < 0 ? null : at, selected, isSelected, itemProps, toggle, selectAll, clear, goTo };
}
