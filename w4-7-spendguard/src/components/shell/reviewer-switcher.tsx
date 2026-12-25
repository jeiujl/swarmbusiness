"use client";

import { ChevronsUpDown } from "lucide-react";
import { Menu, MenuChoice, MenuLabel } from "@/components/ui/menu";
import { cn } from "@/lib/cn";
import type { Person } from "@/lib/types";

export interface ReviewerSwitcherProps {
  reviewers: readonly Person[];
  current: Person;
  onSwitch: (reviewerId: string) => void;
}

/** Who is signed in. Switching shows the two-person rule at work: the same person cannot approve twice. */
export function ReviewerSwitcher({ reviewers, current, onSwitch }: ReviewerSwitcherProps) {
  return (
    <Menu
      label="Signed-in reviewer"
      side="top"
      className="w-64"
      trigger={
        <button
          type="button"
          className={cn(
            "flex w-full items-center gap-2 px-gutter py-2.5 text-left transition-colors duration-150 -outline-offset-2",
            "hover:bg-sheet-2 active:bg-sheet-3 aria-expanded:bg-sheet-2",
          )}
        >
          <span className="min-w-0 flex-1">
            <span className="sr-only">Signed in as</span>{" "}
            <span className="block truncate text-base font-medium">{current.name}</span>
            <span className="block truncate text-xs text-ink-2">{current.title}</span>
          </span>
          <ChevronsUpDown size={14} strokeWidth={2} aria-hidden className="shrink-0 text-ink-2" />
        </button>
      }
    >
      <MenuLabel>Review as</MenuLabel>
      {reviewers.map((person) => (
        <MenuChoice
          key={person.id}
          checked={person.id === current.id}
          description={person.title}
          onSelect={() => onSwitch(person.id)}
        >
          {person.name}
        </MenuChoice>
      ))}
    </Menu>
  );
}
