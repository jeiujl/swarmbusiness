"use client";

import { RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { cn } from "@/lib/cn";
import type { SettingsSection } from "@/lib/settings-edit";
import { useDesk } from "./desk";
import { SECTION_COPY } from "./sections";

export interface SectionPanelProps {
  section: SettingsSection;
  children: ReactNode;
}

/** The frame of every section: its name, what it is for, and the way back to how it started out. */
export function SectionPanel({ section, children }: SectionPanelProps) {
  const { changed, restore } = useDesk();
  const { title } = SECTION_COPY[section];
  return (
    <SectionFrame
      section={section}
      action={
        changed.includes(section) && (
          <Button
            variant="quiet"
            icon={RotateCcw}
            aria-label={`Restore the original ${title.toLowerCase()}`}
            className="-mr-2 px-2.5"
            onClick={() => {
              // The button goes away with the change, so focus moves to what it changed.
              document.getElementById(section)?.focus({ preventScroll: true });
              restore(section);
            }}
          >
            Restore
          </Button>
        )
      }
    >
      {children}
    </SectionFrame>
  );
}

/** The frame on its own, which is also what shows before the shop's settings are known. */
export function SectionFrame({
  section,
  action,
  children,
}: SectionPanelProps & { action?: ReactNode }) {
  const { title, about } = SECTION_COPY[section];
  return (
    <Panel
      id={section}
      aria-labelledby={`${section}-title`}
      tabIndex={-1}
      className="@container scroll-mt-14 lg:scroll-mt-2"
    >
      <PanelHeader
        title={title}
        id={`${section}-title`}
        description={about}
        className="flex-nowrap"
      >
        {action}
      </PanelHeader>
      {children}
    </Panel>
  );
}

/** What you set on the left, what it does on the right. One under the other where space is short. */
export function SplitBody({ children, effect }: { children: ReactNode; effect: ReactNode }) {
  return (
    <div className="grid grow @3xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="min-w-0 p-4">{children}</div>
      <Effect>{effect}</Effect>
    </div>
  );
}

/** The tinted side of a section. Nothing in it is set by hand: it shows what the settings lead to. */
export function Effect({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "min-w-0 border-t border-line bg-steel-50 p-4 @3xl:border-t-0 @3xl:border-l",
        className,
      )}
    >
      {children}
    </div>
  );
}
