"use client";

import { useRef } from "react";
import { cn } from "@/lib/cn";
import { toggleTheme, useTheme } from "@/lib/theme";

/** One button that is a sun by day and a moon by night. */
export function ThemeToggle({ className }: { className?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  const dark = useTheme() === "dark";
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => toggleTheme(ref.current)}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn(
        "theme-toggle grid size-9 place-items-center rounded-full text-ink-2 transition-colors hover:bg-ink/6 hover:text-ink",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
        <mask id="theme-moon">
          <rect width="24" height="24" fill="#fff" />
          <circle className="theme-bite" r="7" cy="8" cx="26" fill="#000" />
        </mask>
        <circle className="theme-core" cx="12" cy="12" r="4.6" fill="currentColor" mask="url(#theme-moon)" />
        <g className="theme-rays" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M12 2.6v1.6M12 19.8v1.6M2.6 12h1.6M19.8 12h1.6M5.35 5.35l1.13 1.13M17.52 17.52l1.13 1.13M5.35 18.65l1.13-1.13M17.52 6.48l1.13-1.13" />
        </g>
      </svg>
    </button>
  );
}
