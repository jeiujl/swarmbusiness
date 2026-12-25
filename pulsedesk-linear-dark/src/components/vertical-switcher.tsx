"use client";

import { ChevronsUpDown } from "lucide-react";
import { VerticalIcon } from "@/components/lead";
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "@/components/ui";
import { VERTICAL_LIST, isVerticalId } from "@/lib/data";
import { usePulse, useVertical } from "@/lib/store";

/** STUB: agent 2 owns this. One choice here swaps every lead, KPI, thread, script and price. */
export function VerticalSwitcher() {
  const vertical = useVertical();
  const setVertical = usePulse((state) => state.setVertical);
  return (
    <Menu>
      <MenuTrigger
        data-testid="vertical-switcher"
        className="inline-flex h-8 items-center gap-2 rounded-md border bg-raised px-2.5 text-sm font-medium hover:border-line-strong pointer-coarse:h-10"
      >
        <VerticalIcon icon={vertical.icon} />
        <span className="max-md:hidden">{vertical.label}</span>
        <span className="md:hidden">{vertical.shortLabel}</span>
        <ChevronsUpDown aria-hidden className="size-3.5 text-ink-3" />
      </MenuTrigger>
      <MenuContent>
        <MenuRadioGroup
          value={vertical.id}
          onValueChange={(id) => isVerticalId(id) && setVertical(id)}
        >
          {VERTICAL_LIST.map((option, i) => (
            <MenuRadioItem
              key={option.id}
              value={option.id}
              hotkey={String(i + 1)}
              data-testid={`vertical-option-${option.id}`}
            >
              <VerticalIcon icon={option.icon} className="text-ink-2" />
              {option.label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
