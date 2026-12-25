"use client";

import type { ReactNode } from "react";
import { isPlainClick } from "@/components/ui/plain-click";
import { TEXT_LINK } from "@/components/ui/text-link";
import { cn } from "@/lib/cn";
import { openRequest, requestHref } from "./open-request";

export interface RequestLinkProps {
  requestId: string;
  /** The item's name, or the id when the sentence around it already names the item. */
  children: ReactNode;
  className?: string;
}

/** Opens a request over the page a person is on, so they never lose their place. */
export function RequestLink({ requestId, children, className }: RequestLinkProps) {
  return (
    <a
      href={requestHref(requestId)}
      className={cn(TEXT_LINK, className)}
      onClick={(event) => {
        if (!isPlainClick(event)) return;
        event.preventDefault();
        openRequest(requestId);
      }}
    >
      {children}
    </a>
  );
}
