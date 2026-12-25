import type { ReactNode } from "react";

/** One key on a keyboard. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid h-5 min-w-5 place-items-center rounded-xs border border-b-2 border-edge bg-field px-1 font-sans text-xs leading-none text-ink">
      {children}
    </kbd>
  );
}
