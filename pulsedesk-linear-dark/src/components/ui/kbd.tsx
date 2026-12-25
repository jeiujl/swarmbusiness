"use client";

import { Fragment } from "react";
import { useIsMac } from "@/lib/hooks";
import { cn } from "@/lib/utils";

const NAMES: Record<string, string> = {
  shift: "⇧",
  enter: "↵",
  esc: "Esc",
  escape: "Esc",
  space: "Space",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  backspace: "⌫",
};

function keyLabel(key: string, isMac: boolean): string {
  if (key === "mod") return isMac ? "⌘" : "Ctrl";
  if (key === "alt") return isMac ? "⌥" : "Alt";
  return NAMES[key] ?? key.toUpperCase();
}

/** Value for aria-keyshortcuts. Sequences such as "g p" have no ARIA spelling. */
export function ariaShortcut(keys: string | undefined): string | undefined {
  if (!keys || keys.includes(" ")) return undefined;
  const named = keys.split("+").map((key) => (key.length === 1 ? key.toUpperCase() : key));
  if (!named.includes("mod")) return named.join("+");
  const rest = named.filter((key) => key !== "mod").join("+");
  return `Meta+${rest} Control+${rest}`;
}

/**
 * Keycaps for a shortcut, in useHotkeys syntax: <Kbd keys="mod+k" />, or <Kbd keys="g p" />
 * for "G then P".
 * Hidden on touch screens, where the hint is no use.
 */
export function Kbd({
  keys,
  inverse = false,
  className,
}: {
  keys: string;
  /** Take the colour of the button it sits on. */
  inverse?: boolean;
  className?: string;
}) {
  const isMac = useIsMac();
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center gap-0.5 pointer-coarse:hidden", className)}
    >
      {keys.split(" ").map((combo, i) => (
        <Fragment key={combo + i}>
          {i > 0 && <span className="px-0.5 text-2xs font-normal text-ink-3">then</span>}
          {combo.split("+").map((key) => (
            <kbd
              key={key}
              className={cn(
                "inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-sm px-1 font-sans text-2xs font-medium",
                inverse ? "bg-current/10" : "border bg-hover text-ink-2",
              )}
            >
              {keyLabel(key, isMac)}
            </kbd>
          ))}
        </Fragment>
      ))}
    </span>
  );
}
