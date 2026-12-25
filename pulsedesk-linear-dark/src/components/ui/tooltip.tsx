"use client";

import { Tooltip as Radix } from "radix-ui";
import { type ComponentProps, type ReactNode, useEffect } from "react";
import { Kbd } from "./kbd";

const MOVES_FOCUS = /^(Tab|Home|End|Arrow.+)$/;

/** False after a click, Enter or Escape: focus that follows one of those was handed back. */
let movedByKey = false;

export function TooltipProvider(props: ComponentProps<typeof Radix.Provider>) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      movedByKey = MOVES_FOCUS.test(event.key);
    };
    const onPointerDown = () => {
      movedByKey = false;
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, []);
  return <Radix.Provider {...props} />;
}

/**
 * Wraps one focusable element. Opens on hover and when somebody moves to it by key,
 * but not when a menu or dialog closes and gives focus back to its button.
 */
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
      <Radix.Trigger asChild onFocus={(event) => movedByKey || event.preventDefault()}>
        {children}
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className="z-60 flex max-w-72 items-center gap-2 rounded-md bg-raised px-2 py-1 text-xs text-pretty text-ink shadow-pop select-none data-[state=delayed-open]:animate-fade-in"
        >
          {content}
          {hotkey && <Kbd keys={hotkey} />}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
