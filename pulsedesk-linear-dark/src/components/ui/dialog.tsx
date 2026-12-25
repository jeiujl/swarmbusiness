"use client";

import { X } from "lucide-react";
import { Dialog as Radix } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconButton } from "./button";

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

function Overlay() {
  return (
    <Radix.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-fade-in" />
  );
}

function PanelBody({ title, hideTitle, description, footer, children }: PanelProps) {
  return (
    <>
      <div className={cn("flex items-start gap-3 border-b px-4 py-3", hideTitle && "sr-only")}>
        <div className="min-w-0 flex-1">
          <Radix.Title className="text-base font-semibold">{title}</Radix.Title>
          {description && (
            <Radix.Description className="mt-0.5 text-sm text-ink-2">{description}</Radix.Description>
          )}
        </div>
        <Radix.Close asChild>
          <IconButton icon={X} label="Close" size="sm" className="-mr-1" />
        </Radix.Close>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3">{footer}</div>
      )}
    </>
  );
}

/** Centred on desktop, docked to the bottom edge on a phone. */
export function DialogContent({ className, ...panel }: PanelProps) {
  return (
    <Radix.Portal>
      <Overlay />
      <Radix.Content
        {...(panel.description ? {} : { "aria-describedby": undefined })}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-xl bg-raised shadow-pop outline-none data-[state=open]:animate-sheet-bottom",
          "md:inset-x-auto md:top-[14vh] md:bottom-auto md:left-1/2 md:max-h-[72vh] md:w-[min(32rem,calc(100vw-2rem))] md:-translate-x-1/2 md:rounded-xl md:data-[state=open]:animate-fade-in",
          className,
        )}
      >
        <PanelBody {...panel} />
      </Radix.Content>
    </Radix.Portal>
  );
}

/** Slides in from the right on desktop, up from the bottom on a phone. */
export function SheetContent({ className, ...panel }: PanelProps) {
  return (
    <Radix.Portal>
      <Overlay />
      <Radix.Content
        {...(panel.description ? {} : { "aria-describedby": undefined })}
        className={cn(
          "fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-xl bg-raised shadow-pop outline-none data-[state=open]:animate-sheet-bottom",
          "md:inset-x-auto md:inset-y-0 md:right-0 md:max-h-none md:w-[26rem] md:rounded-none md:data-[state=open]:animate-sheet-right",
          className,
        )}
      >
        <PanelBody {...panel} />
      </Radix.Content>
    </Radix.Portal>
  );
}
