import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { BrandMark } from "./brand-mark";
import { isCurrent, NAV_GROUPS, REVIEW } from "./navigation";

export interface RailProps {
  pathname: string;
  waitingCount: number;
  tenant: string;
  /** The reviewer switcher. */
  footer: ReactNode;
}

/** The line of the page you are on: a fill and an ink bar, so that it does not depend on a faint shade. */
export const CURRENT_LINE = cn(
  "bg-sheet-3 font-medium text-ink",
  "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-ink before:mark-fill",
);

/** The desktop navigation: an index, set like one, with the only figure in it on the line that needs someone. */
export function Rail({ pathname, waitingCount, tenant, footer }: RailProps) {
  return (
    <aside
      aria-label="Workspace"
      className="sticky top-0 flex h-dvh flex-col overflow-y-auto border-r border-line max-lg:hidden"
    >
      <Link
        href="/"
        className={cn(
          "flex h-(--bar-height) shrink-0 items-center gap-2.5 border-b border-line px-gutter",
          "text-lg font-semibold -outline-offset-2",
        )}
      >
        <BrandMark />
        SpendGuard
      </Link>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-4 py-3">
        {NAV_GROUPS.map((group) => (
          <ul key={group[0].href}>
            {group.map((item) => {
              const current = isCurrent(item, pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative flex h-8 items-center justify-between px-gutter text-base",
                      "transition-colors duration-150 -outline-offset-2",
                      current ? CURRENT_LINE : "text-ink-2 hover:bg-sheet-2 hover:text-ink",
                    )}
                  >
                    {item.label}{" "}
                    {item === REVIEW ? <WaitingCount count={waitingCount} /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
      </nav>
      <div className="border-t border-line">
        {/* The padding below matches the gap under the reviewer menu, so the open menu covers the name whole. */}
        <p className="truncate px-gutter pt-2.5 pb-1 text-xs text-ink-2">{tenant}</p>
        {footer}
      </div>
    </aside>
  );
}

/** How many purchases wait for a person. Amber, because waiting is a decision still to be made. Nothing at zero. */
export function WaitingCount({ count, className }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span className={cn("figure text-sm font-semibold text-review-ink", className)}>
      {count} <span className="sr-only">waiting</span>
    </span>
  );
}
