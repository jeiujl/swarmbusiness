"use client";

import { Check, type LucideIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Kbd } from "./kbd";

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;
export const MenuRadioGroup = DropdownMenu.RadioGroup;
export const MenuGroup = DropdownMenu.Group;

const ITEM =
  "flex min-h-8 cursor-default items-center gap-2 rounded-sm px-2 text-sm text-ink outline-none select-none data-[disabled]:text-ink-3 data-[highlighted]:bg-selected pointer-coarse:min-h-11";

export function MenuContent({
  className,
  sideOffset = 6,
  align = "start",
  ...props
}: ComponentProps<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        sideOffset={sideOffset}
        align={align}
        collisionPadding={8}
        className={cn(
          "z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-48 overflow-y-auto rounded-lg bg-raised p-1 shadow-pop data-[state=open]:animate-pop-in",
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  );
}

export function MenuItem({
  icon: Icon,
  hotkey,
  danger = false,
  className,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & {
  icon?: LucideIcon;
  hotkey?: string;
  danger?: boolean;
}) {
  return (
    <DropdownMenu.Item className={cn(ITEM, danger && "text-missed-ink", className)} {...props}>
      {Icon && <Icon aria-hidden className="size-4 shrink-0 text-ink-2" strokeWidth={1.75} />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hotkey && <Kbd keys={hotkey} />}
    </DropdownMenu.Item>
  );
}

export function MenuRadioItem({
  className,
  children,
  hotkey,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem> & { hotkey?: string }) {
  return (
    <DropdownMenu.RadioItem className={cn(ITEM, className)} {...props}>
      <span className="flex min-w-0 flex-1 items-center gap-2">{children}</span>
      <DropdownMenu.ItemIndicator>
        <Check aria-hidden className="size-4" strokeWidth={2} />
      </DropdownMenu.ItemIndicator>
      {hotkey && <Kbd keys={hotkey} />}
    </DropdownMenu.RadioItem>
  );
}

export function MenuLabel({ className, ...props }: ComponentProps<typeof DropdownMenu.Label>) {
  return <DropdownMenu.Label className={cn("px-2 py-1.5 text-xs text-ink-3", className)} {...props} />;
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="-mx-1 my-1 h-px bg-line" />;
}
