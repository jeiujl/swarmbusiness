"use client";

import { X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./button";
import { cn } from "./cn";

/** Modal built on the native dialog element, which handles focus and Escape. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  hideHeader,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Keep the title for screen readers but do not draw a header. */
  hideHeader?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  /* Close when the page behind it is hidden, so it is not open on the way back. */
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className={cn(
        "m-auto max-h-[min(85dvh,46rem)] w-[min(92vw,34rem)] overflow-hidden rounded-md border border-rule-strong bg-raised p-0 text-ink shadow-lift",
        "backdrop:bg-ink/35 night:backdrop:bg-sunk/70",
        className,
      )}
    >
      <div className="flex max-h-[inherit] flex-col">
        {hideHeader ? (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        ) : (
          <header className="flex items-start justify-between gap-4 border-b px-5 py-4">
            <div>
              <h2 id={titleId} className="text-heading">
                {title}
              </h2>
              {description ? <p className="mt-1 text-body text-ink-2">{description}</p> : null}
            </div>
            <IconButton
              label="Close"
              size="sm"
              className="-mr-1.5"
              onClick={() => ref.current?.close()}
            >
              <X size={16} aria-hidden="true" />
            </IconButton>
          </header>
        )}
        <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
        {footer ? (
          <footer className="flex items-center justify-end gap-2 border-t px-5 py-3">
            {footer}
          </footer>
        ) : null}
      </div>
    </dialog>
  );
}
