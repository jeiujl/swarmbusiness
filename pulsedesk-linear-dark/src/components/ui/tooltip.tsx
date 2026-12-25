"use client";

import { Tooltip as Radix } from "radix-ui";
import type { ReactNode } from "react";
import { Kbd } from "./kbd";

export const TooltipProvider = Radix.Provider;

/** Wraps one focusable element. Opens on hover and on keyboard focus. */
export function Tooltip({
  content,
  hotkey,
  side = "bottom",
  children,
}: {
  content: ReactNode;
  hotkey?: string;
  side?: "top" | "right" | "bottom" | "left";
  children: ReactNode;
}) {
  return (
    <Radix.Root>
      <Radix.Trigger asChild>{children}</Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className="z-60 flex max-w-72 items-center gap-2 rounded-md bg-raised px-2 py-1 text-xs text-ink shadow-pop data-[state=delayed-open]:animate-fade-in"
        >
          {content}
          {hotkey && <Kbd keys={hotkey} />}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
