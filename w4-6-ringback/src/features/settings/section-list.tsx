"use client";

import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Lamp } from "@/components/ui/lamp";
import { Menu } from "@/components/ui/menu";
import { cn } from "@/lib/cn";
import { SETTINGS_SECTIONS, type SettingsSection } from "@/lib/settings-edit";
import { SECTION_COPY } from "./sections";
import { goToSection, useCurrentSection } from "./use-current-section";

export interface SectionListProps {
  /** Sections that differ from how the shop started out. */
  changed: readonly SettingsSection[];
  /** The last change is only just stored. */
  justSaved: boolean;
}

/** Beside the sections from laptops up. Always in view, and lit where you are. */
export function SectionList({ changed, justSaved }: SectionListProps) {
  const current = useCurrentSection();
  return (
    <nav
      aria-label="Settings sections"
      className="sticky top-[calc(var(--console-h)+1.25rem)] hidden self-start lg:block"
    >
      <ul className="border-l border-line">
        {SETTINGS_SECTIONS.map((section) => {
          const here = section === current;
          return (
            <li key={section}>
              <a
                href={`#${section}`}
                aria-current={here ? "true" : undefined}
                className={cn(
                  "relative flex min-h-10 items-center justify-between gap-2 py-1.5 pr-2 pl-3.5 transition-colors duration-100 pointer-coarse:min-h-11",
                  here
                    ? "bg-navy-800 font-semibold text-white before:absolute before:inset-y-0 before:-left-px before:w-1 before:bg-hivis"
                    : "text-steel-300 hover:bg-navy-800/50 hover:text-white",
                )}
              >
                {SECTION_COPY[section].title}
                {changed.includes(section) && (
                  <span className="text-xs font-normal text-steel-300">Changed</span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
      <SavedNote justSaved={justSaved} className="mt-4 pl-3.5" />
    </nav>
  );
}

/** The same list on phones and tablets: one button that says where you are and stays under the console. */
export function SectionPicker({ changed, justSaved }: SectionListProps) {
  const current = useCurrentSection();
  return (
    <nav
      aria-label="Settings sections"
      className="surface-console sticky top-(--console-h) z-20 -mx-3.5 mb-3.5 flex items-center justify-between gap-3 border-y border-line px-3.5 py-1.5 md:-mx-6 md:px-6 lg:hidden"
    >
      <Menu
        label="Settings sections"
        items={SETTINGS_SECTIONS.map((section) => ({
          label: SECTION_COPY[section].title,
          detail: changed.includes(section) ? "Changed" : undefined,
          checked: section === current,
          onSelect: () => goToSection(section),
        }))}
      >
        {(trigger) => (
          <Button variant="quiet" className="-ml-2 px-2" {...trigger}>
            <span className="flex items-center gap-2">
              {SECTION_COPY[current].title}
              <ChevronDown aria-hidden="true" strokeWidth={2.4} className="size-4 translate-y-px" />
            </span>
          </Button>
        )}
      </Menu>
      <SavedNote justSaved={justSaved} />
    </nav>
  );
}

function SavedNote({ justSaved, className }: { justSaved: boolean; className?: string }) {
  return (
    <p className={cn("flex items-baseline gap-2 text-sm text-steel-300", className)}>
      <Lamp tone={justSaved ? "green" : "off"} size="sm" className="translate-y-px" />
      {justSaved ? <span className="font-medium text-white">Saved</span> : "Saves as you type"}
    </p>
  );
}
