"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconButton } from "./button";

/**
 * The browser's own dialog: it traps focus, closes on Escape and gives focus
 * back to the button that opened it. Clicking outside closes it too.
 *
 *   <Dialog open={open} onClose={() => setOpen(false)} title="Remove this creator?"
 *     footer={<Button look="primary" onClick={remove}>Remove</Button>}>
 *     Their reels and drafts are deleted from this browser.
 *   </Dialog>
 */
export function Dialog({
  open,
  onClose,
  title,
  footer,
  side = "middle",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Buttons, main one first. */
  footer?: ReactNode;
  /** `right` is a full-height panel, for menus on a phone. */
  side?: "middle" | "right";
  children: ReactNode;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (open && !element?.open) element?.showModal();
    if (!open && element?.open) element.close();
  }, [open]);

  const place =
    side === "right"
      ? "mr-0 ml-auto h-dvh max-h-none w-[min(22rem,100vw-2.5rem)] border-l border-edge"
      : "m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,100vw-2rem)] rounded-lg border border-edge";

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close();
      }}
      className={`bg-paper text-soot shadow-lift backdrop:bg-soot/35 ${place}`}
    >
      {open && (
        <div className="flex max-h-[inherit] min-h-full flex-col">
          <div className="flex items-center justify-between gap-4 pt-4 pr-3 pl-5">
            <h2 id={id} className="text-xl">
              {title}
            </h2>
            <IconButton icon="close" label="Close" look="plain" onClick={() => dialog.current?.close()} />
          </div>
          <div className="min-h-0 grow overflow-y-auto px-5 pt-2 pb-5">{children}</div>
          {footer && (
            <div className="flex flex-row-reverse flex-wrap justify-start gap-2 border-t border-rule px-5 py-3.5">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
