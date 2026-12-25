"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { MessageEvent } from "./thread-items";

type Author = MessageEvent["author"];

/**
 * Who is talking has to survive a greyscale screen share: side first, then surface.
 * The customer is filled on the left; the AI is an outline on the right; a person is solid.
 */
const SURFACE: Record<Author, string> = {
  customer: "rounded-bl-xs bg-raised",
  ai: "rounded-br-xs border border-line-strong",
  human: "rounded-br-xs bg-white/14",
};

export function MessageBubble({
  author,
  label,
  footer,
  className,
  children,
  ...props
}: ComponentProps<"div"> & {
  author: Author;
  /** Name row, shown when the sender changes. */
  label?: ReactNode;
  /** Time, or why it did not arrive. */
  footer?: ReactNode;
}) {
  const incoming = author === "customer";
  return (
    <div
      className={cn(
        "flex max-w-[min(86%,34rem)] flex-col gap-1",
        incoming ? "items-start self-start" : "items-end self-end",
      )}
    >
      {label && <div className="px-0.5 text-xs font-medium text-ink-3">{label}</div>}
      <div
        className={cn(
          "max-w-full rounded-lg px-3 py-2 text-base break-words whitespace-pre-wrap",
          SURFACE[author],
          className,
        )}
        {...props}
      >
        {children}
      </div>
      {footer && <div className="px-0.5 text-2xs text-ink-3">{footer}</div>}
    </div>
  );
}
