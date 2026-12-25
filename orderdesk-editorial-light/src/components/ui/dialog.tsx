"use client";

import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./button";

/** Opens and closes a native dialog, which traps focus, answers Escape and makes the page inert. */
export function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return ref;
}

/** A centred dialog for a short task or a question. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "sm",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
}) {
  const ref = useModal(open);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={clsx(
        "m-auto max-h-[min(720px,calc(100dvh-3rem))] w-[calc(100vw-2rem)] rounded-panel bg-paper text-ink shadow-pop",
        "backdrop:bg-ink/20 open:flex open:flex-col",
        { sm: "max-w-[460px]", md: "max-w-[640px]", lg: "max-w-[920px]" }[width],
      )}
    >
      <header className="flex items-start justify-between gap-4 px-6 pt-5">
        <div className="min-w-0">
          <h2 className="text-heading font-semibold">{title}</h2>
          {description ? <p className="mt-1 text-body text-ink-2">{description}</p> : null}
        </div>
        <IconButton label="Close" icon={<X className="size-4" />} onClick={onClose} className="-mt-1 -mr-2" />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      {footer ? (
        <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4">
          {footer}
        </footer>
      ) : null}
    </dialog>
  );
}
