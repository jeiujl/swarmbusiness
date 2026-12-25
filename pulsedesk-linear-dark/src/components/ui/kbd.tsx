"use client";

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
 * Keycaps for a shortcut, in useHotkeys syntax: <Kbd keys="mod+k" />, <Kbd keys="g p" />.
 * Hidden on touch screens, where the hint is no use.
 */
export function Kbd({
  keys,
  inverse = false,
  className,
}: {
  keys: string;
  /** On a white button. */
  inverse?: boolean;
  className?: string;
}) {
  const isMac = useIsMac();
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center gap-0.5 pointer-coarse:hidden", className)}
    >
      {keys
        .split(" ")
        .flatMap((combo) => combo.split("+"))
        .map((key, i) => (
          <kbd
            key={`${key}-${i}`}
            className={cn(
              "inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-sm px-1 font-sans text-2xs font-medium",
              inverse ? "bg-black/10 text-black/70" : "border bg-hover text-ink-2",
            )}
          >
            {keyLabel(key, isMac)}
          </kbd>
        ))}
    </span>
  );
}
