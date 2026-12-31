"use client";

import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { IconButton } from "./button";
import { useBackdrop, useModal } from "./dialog";

/** A panel along the right edge, for the detail of one thing in a list. */
export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const id = useId();
  const ref = useModal(open);
  const backdrop = useBackdrop(onClose);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      {...backdrop}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[480px] bg-paper text-ink shadow-pop backdrop:bg-ink/20 open:flex open:animate-drawer open:flex-col"
    >
      {open ? (
        <>
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4 max-sm:px-5">
            <div className="min-w-0">
              <h2 id={id} className="text-heading font-semibold text-balance">
                {title}
              </h2>
              {description ? <p className="mt-0.5 text-body text-ink-2">{description}</p> : null}
            </div>
            <IconButton
              label="Close"
              icon={<X className="size-4" />}
              onClick={onClose}
              className="-my-1.5 -mr-2"
            />
          </header>
          <div data-dialog-body className="min-h-0 flex-1 overflow-y-auto px-6 py-5 focus-visible:-outline-offset-2 max-sm:px-5">
            {children}
          </div>
          {footer ? <footer className="border-t border-line px-6 py-4 max-sm:px-5">{footer}</footer> : null}
        </>
      ) : null}
    </dialog>
  );
}
