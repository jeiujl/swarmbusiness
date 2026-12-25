"use client";

import { X } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";
import { cn } from "@/lib/cn";
import { LiveRegion } from "./announcer";
import { DemoBadge } from "./demo-badge";
import { IconButton } from "./icon-button";
import { useLastOpenProps, useModal } from "./use-modal";
import { useScrollFocus } from "./use-scroll-focus";

export interface DrawerProps {
  open: boolean;
  /** Called for Escape, a click outside and the close button. Set `open` to false in response. */
  onClose: () => void;
  /** The heading, and the name a screen reader gives the drawer. */
  title: ReactNode;
  /** Beside the title, or under it when both do not fit on a line: a request id, a date. */
  meta?: ReactNode;
  /** Buttons to the left of the close button. */
  actions?: ReactNode;
  /**
   * Stays at the bottom while the content scrolls. For the actions that decide something. Several buttons line up in a
   * row, and a single block, such as a note with its buttons, gets the whole width.
   */
  footer?: ReactNode;
  /** Set to false when the content sets its own padding, for example a table that runs to the edges. */
  padded?: boolean;
  children: ReactNode;
}

/** A panel on the right: 600px from 1024px up, the whole screen below that. Focus returns to the opener on close. */
export function Drawer(props: DrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const contentTabIndex = useScrollFocus(content);
  const titleId = useId();
  const handlers = useModal(ref, props.open, props.onClose);
  const shown = useLastOpenProps(props);

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="drawer sheet" {...handlers}>
      {shown ? (
        <div className="flex h-full flex-col">
          {/* On a phone the drawer covers the top bar, and the badge must never be out of sight. */}
          <div className="shrink-0 px-gutter pt-2 lg:hidden">
            <DemoBadge className="w-fit" />
          </div>
          {/* A title is never cut short: it says what is being bought. With one line, the rule meets the top bar's. */}
          <header className="flex shrink-0 items-start gap-3 border-b border-line pt-1.5 pr-2 pb-1.25 pl-gutter max-lg:py-0.5">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 py-2 max-lg:py-3">
              <h2 id={titleId} data-autofocus tabIndex={-1} className="text-base font-semibold outline-none">
                {shown.title}
              </h2>
              {shown.meta ? <div className="text-xs text-ink-2">{shown.meta}</div> : null}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {shown.actions}
              <IconButton icon={X} label="Close" onClick={props.onClose} tooltipSide="bottom" />
            </div>
          </header>
          <div
            ref={content}
            tabIndex={contentTabIndex}
            className={cn(
              "@container/pane relative min-h-0 flex-1 overflow-y-auto overscroll-contain",
              "focus-visible:-outline-offset-2",
            )}
          >
            {shown.padded === false ? shown.children : <div className="px-gutter py-5">{shown.children}</div>}
          </div>
          {shown.footer ? (
            <footer
              className={cn(
                "flex shrink-0 flex-wrap items-center gap-2 border-t border-line-strong px-gutter pt-3",
                "pb-[max(0.75rem,env(safe-area-inset-bottom))] [&>:only-child:not(a,button)]:w-full",
              )}
            >
              {shown.footer}
            </footer>
          ) : null}
        </div>
      ) : null}
      <LiveRegion />
    </dialog>
  );
}
