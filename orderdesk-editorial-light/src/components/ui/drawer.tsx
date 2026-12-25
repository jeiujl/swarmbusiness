"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./button";
import { useModal } from "./dialog";

/** A panel along the right edge, for the detail of one thing in a list. */
export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useModal(open);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[480px] bg-paper text-ink shadow-pop backdrop:bg-ink/20 open:flex open:flex-col"
    >
      <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <h2 className="min-w-0 text-heading font-semibold">{title}</h2>
        <IconButton label="Close" icon={<X className="size-4" />} onClick={onClose} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      {footer ? <footer className="border-t border-line px-6 py-4">{footer}</footer> : null}
    </dialog>
  );
}
