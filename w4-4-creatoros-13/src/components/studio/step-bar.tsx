"use client";

import { usePathname } from "next/navigation";
import { LinkButton } from "@/components/ui/button";
import { FLOW, navItemFor } from "@/lib/nav";
import { ExportButton } from "./export-button";

/**
 * Back and Next through the seven main steps. On a phone it stays at the bottom
 * of the screen; on a wide one it is the last line of the page.
 */
export function StepBar() {
  const item = navItemFor(usePathname());
  if (!item?.step) return null;
  const back = FLOW[item.step - 2];
  const next = FLOW[item.step];
  return (
    <nav
      aria-label="Steps"
      className="sticky bottom-0 z-20 flex items-center justify-between gap-3 border-t border-rule bg-paper px-4 py-2 sm:px-6 lg:static lg:mx-10 lg:mt-6 lg:max-w-[71rem] lg:px-0 lg:py-6"
    >
      {back ? (
        <LinkButton href={back.href} aria-label={`Back: ${back.label}`}>
          Back
        </LinkButton>
      ) : (
        <span />
      )}
      {next ? (
        <LinkButton href={next.href} className="min-w-0">
          <span className="truncate">Next: {next.label}</span>
        </LinkButton>
      ) : (
        <ExportButton look="secondary" size="md" />
      )}
    </nav>
  );
}
