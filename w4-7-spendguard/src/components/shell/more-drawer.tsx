"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Drawer } from "@/components/ui/drawer";
import { cn } from "@/lib/cn";
import type { Person } from "@/lib/types";
import { isCurrent, NAV_GROUPS, REVIEW } from "./navigation";
import { PanelsSwitch } from "./panels-switch";
import { CURRENT_LINE, WaitingCount } from "./rail";

export interface MoreDrawerProps {
  open: boolean;
  onClose: () => void;
  pathname: string;
  waitingCount: number;
  tenant: string;
  reviewers: readonly Person[];
  reviewer: Person;
  onSwitchReviewer: (reviewerId: string) => void;
  /** The "Reset demo" button. */
  reset: ReactNode;
}

/** Everything the rail and the top bar hold on a desktop, for a phone. */
export function MoreDrawer(props: MoreDrawerProps) {
  const { open, onClose, pathname, waitingCount, tenant, reviewers, reviewer, onSwitchReviewer, reset } = props;
  return (
    <Drawer open={open} onClose={onClose} title="Menu" padded={false}>
      <nav aria-label="All pages" className="py-2">
        {NAV_GROUPS.map((group) => (
          <ul key={group[0].href} className="not-first:mt-2 not-first:border-t not-first:border-line not-first:pt-2">
            {group.map((item) => {
              const current = isCurrent(item, pathname);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative flex h-11 items-center gap-3 px-gutter text-lg -outline-offset-2",
                      current ? CURRENT_LINE : "active:bg-sheet-2",
                    )}
                  >
                    <Icon size={18} strokeWidth={2} aria-hidden className="text-ink-2" />
                    {item.label}
                    {item === REVIEW ? <WaitingCount count={waitingCount} className="ml-auto" /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
      </nav>

      <fieldset className="border-t border-line px-gutter py-4">
        <legend className="sr-only">Review as</legend>
        <p aria-hidden className="pb-1 text-sm text-ink-2">
          Review for {tenant} as
        </p>
        {reviewers.map((person) => (
          <label key={person.id} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="reviewer"
              checked={person.id === reviewer.id}
              onChange={() => onSwitchReviewer(person.id)}
              className="size-4 shrink-0 appearance-none rounded-full border border-control checked:border-5 checked:border-ink"
            />
            <span>
              <span className="block text-base font-medium">{person.name}</span>
              <span className="block text-xs text-ink-2">{person.title}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex items-center justify-between border-t border-line px-gutter py-3">
        <PanelsSwitch />
        {reset}
      </div>
    </Drawer>
  );
}
