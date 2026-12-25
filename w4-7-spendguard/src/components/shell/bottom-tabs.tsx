import { Ellipsis } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { isCurrent, NAV_GROUPS, REVIEW, TABS } from "./navigation";
import { WaitingCount } from "./rail";

export interface BottomTabsProps {
  pathname: string;
  waitingCount: number;
  onMore: () => void;
}

const TAB = "relative flex h-full w-full flex-col items-center justify-center gap-1 text-xs -outline-offset-2";
const CURRENT = cn(
  "font-medium text-ink",
  "before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-ink before:mark-fill",
);

/** The phone's navigation. "More" is the current tab on the pages that are listed behind it. */
export function BottomTabs({ pathname, waitingCount, onMore }: BottomTabsProps) {
  const behindMore = NAV_GROUPS.flat().some((item) => !TABS.includes(item) && isCurrent(item, pathname));
  return (
    <nav
      aria-label="Main"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 h-(--shell-bottom) lg:hidden",
        "border-t border-line-strong bg-frame pb-[env(safe-area-inset-bottom)]",
      )}
    >
      <ul className="grid h-full grid-cols-4">
        {TABS.map((item) => {
          const current = isCurrent(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(TAB, current ? CURRENT : "text-ink-2")}
              >
                <span className="relative">
                  <Icon size={18} strokeWidth={2} aria-hidden />
                  {item === REVIEW ? (
                    <WaitingCount
                      count={waitingCount}
                      className="absolute -top-1 left-full ml-1.5 text-xs leading-none"
                    />
                  ) : null}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <button type="button" onClick={onMore} className={cn(TAB, behindMore ? CURRENT : "text-ink-2")}>
            <Ellipsis size={18} strokeWidth={2} aria-hidden />
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}
