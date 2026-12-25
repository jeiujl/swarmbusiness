"use client";

import { ChevronDown } from "lucide-react";
import { useId } from "react";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@/components/ui";

/** A form field that picks one of a few. */
export function PickMenu({
  label,
  value,
  onPick,
  options,
}: {
  label: string;
  value: string;
  onPick: (value: string) => void;
  options: { value: string; label: string; note?: string }[];
}) {
  const id = useId();
  const picked = options.find((option) => option.value === value);
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <span id={`${id}-label`} className="text-sm font-medium">
        {label}
      </span>
      <Menu>
        <MenuTrigger
          aria-labelledby={`${id}-label ${id}-value`}
          className="flex h-8 w-full items-center gap-2 rounded-md border bg-raised px-2.5 text-left text-sm hover:border-line-strong data-[state=open]:border-white/45 pointer-coarse:h-11 pointer-coarse:text-lg"
        >
          <span id={`${id}-value`} className="min-w-0 flex-1 truncate">
            {picked?.label}
          </span>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-3" strokeWidth={1.75} />
        </MenuTrigger>
        <MenuContent className="min-w-(--radix-dropdown-menu-trigger-width)">
          <MenuRadioGroup value={value} onValueChange={onPick}>
            {options.map((option) => (
              <MenuRadioItem key={option.value} value={option.value}>
                <span className="truncate">{option.label}</span>
                {option.note && (
                  <span className="truncate text-xs text-ink-3">{option.note}</span>
                )}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
    </div>
  );
}
