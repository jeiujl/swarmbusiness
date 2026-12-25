"use client";

import { X } from "lucide-react";
import { Dialog as Radix } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconButton } from "./button";
import { useReturnFocus } from "./return-focus";

export const Dialog = Radix.Root;
export const DialogTrigger = Radix.Trigger;
export const DialogClose = Radix.Close;

interface PanelProps {
  title: string;
  /** Hide the title from view when the content already says it. Screen readers still get it. */
  hideTitle?: boolean;
  description?: ReactNode;
  footer?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export function DialogOverlay() {
  return (
    <Radix.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-fade-in" />
  );
}

/** Starts in the first field, except on a phone where that would throw up the keyboard. */
function focusFirstField(event: Event): void {
  event.preventDefault();
  const panel = event.currentTarget as HTMLElement;
  const field = window.matchMedia("(pointer: fine)").matches
    ? panel.querySelector<HTMLElement>(
        "[data-panel-body] :is(input, textarea, select):not(:disabled)",
      )
    : null;
  (field ?? panel).focus();
}

function Panel({ title, hideTitle = false, description, footer, className, children }: PanelProps) {
  const onCloseAutoFocus = useReturnFocus();
  return (
    <Radix.Content
      {...(description ? {} : { "aria-describedby": undefined })}
      onOpenAutoFocus={focusFirstField}
      onCloseAutoFocus={onCloseAutoFocus}
      className={cn(
        "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-xl bg-raised pb-(--safe-bottom) shadow-pop outline-hidden data-[state=open]:animate-sheet-bottom md:pb-0",
        className,
      )}
    >
      <div className={cn("flex items-start gap-3", !hideTitle && "border-b px-4 py-3")}>
        <div className={cn("min-w-0 flex-1", hideTitle && "sr-only")}>
          <Radix.Title className="text-base font-semibold text-pretty">{title}</Radix.Title>
          {description && (
            <Radix.Description className="mt-0.5 text-sm text-pretty text-ink-2">
              {description}
            </Radix.Description>
          )}
        </div>
        <Radix.Close asChild>
          <IconButton
            icon={X}
            label="Close"
            size="sm"
            className={cn("-my-0.5 -mr-1", hideTitle && "absolute top-2 right-2 z-10 m-0")}
          />
        </Radix.Close>
      </div>
      <div data-panel-body className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {children}
      </div>
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3">
          {footer}
        </div>
      )}
    </Radix.Content>
  );
}

/** Centred on desktop, docked to the bottom edge on a phone. */
export function DialogContent({ className, ...panel }: PanelProps) {
  return (
    <Radix.Portal>
      <DialogOverlay />
      <Panel
        className={cn(
          "md:inset-x-auto md:top-[14vh] md:bottom-auto md:left-1/2 md:max-h-[72vh] md:w-[min(32rem,calc(100vw-2rem))] md:-translate-x-1/2 md:rounded-xl md:data-[state=open]:animate-fade-in",
          className,
        )}
        {...panel}
      />
    </Radix.Portal>
  );
}

/** Slides in from the right on desktop, up from the bottom on a phone. */
export function SheetContent({ className, ...panel }: PanelProps) {
  return (
    <Radix.Portal>
      <DialogOverlay />
      <Panel
        className={cn(
          "md:inset-x-auto md:inset-y-0 md:right-0 md:max-h-none md:w-[26rem] md:rounded-none md:data-[state=open]:animate-sheet-right",
          className,
        )}
        {...panel}
      />
    </Radix.Portal>
  );
}
