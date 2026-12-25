"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { Toaster } from "./toast";

interface ModalProps {
  open: boolean;
  /** Called for the close button, Escape and a press outside. The parent sets `open` to false. */
  onClose: () => void;
  title: ReactNode;
  /** One line under the title. */
  description?: ReactNode;
  /** Buttons along the bottom edge. They stay put while the content scrolls. */
  footer?: ReactNode;
  /** Receives focus on opening. Otherwise the window itself does, and Tab moves into it. */
  initialFocus?: RefObject<HTMLElement | null>;
  children?: ReactNode;
}

/**
 * The page behind stops scrolling, so its scrollbar goes away. Its width is kept as padding (see
 * globals.css), or everything behind the window would jump sideways on Windows.
 */
function keepPageWidth() {
  if (document.querySelector("dialog[open]")) return;
  const root = document.documentElement;
  root.style.setProperty("--scrollbar-w", `${window.innerWidth - root.clientWidth}px`);
}

interface Frame {
  /** Lays the sheet out inside the full-window dialog. */
  dialog: string;
  /** Size, corners and the way it comes in. */
  sheet: string;
}

/**
 * Built on the browser's own modal dialog: the page behind goes inert, Tab stays inside and focus goes
 * back to whatever opened it. The <dialog> covers the whole window and stays transparent, so a press
 * outside the sheet lands on the dialog itself.
 */
function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  initialFocus,
  children,
  frame,
  surface = "surface-paper",
}: ModalProps & { frame: Frame; surface?: "surface-paper" | "surface-console" }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const pressedOutside = useRef(false);

  // Whatever was last shown stays on the sheet while it leaves, even if the parent has already let go
  // of the record behind it.
  const [shown, setShown] = useState({ title, description, footer, children });
  if (
    open &&
    (shown.title !== title ||
      shown.description !== description ||
      shown.footer !== footer ||
      shown.children !== children)
  ) {
    setShown({ title, description, footer, children });
  }
  const view = open ? { title, description, footer, children } : shown;

  // A form inside starts fresh each time the sheet opens.
  const [visits, setVisits] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setVisits(visits + 1);
  }

  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    if (!element.open) {
      keepPageWidth();
      if (element.showModal) element.showModal();
      else element.setAttribute("open", "");
    }
    (initialFocus?.current ?? sheet.current)?.focus({ preventScroll: true });
    return () => {
      if (element.close) element.close();
      else element.removeAttribute("open");
    };
  }, [open, initialFocus]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}title`}
      aria-describedby={view.description ? `${id}description` : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        // The browser can close it on its own, for example on a second Escape. It says so a moment late,
        // so a window that has been opened again since then stays open.
        if (open && !dialog.current?.open) onClose();
      }}
      onPointerDown={(event) => {
        pressedOutside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent text-inherit",
        "backdrop:bg-handset/75 backdrop:opacity-0 backdrop:transition-[opacity,display,overlay] backdrop:transition-discrete backdrop:duration-150 open:backdrop:opacity-100 starting:open:backdrop:opacity-0",
        "transition-[display,overlay] transition-discrete duration-150 open:flex",
        "group/modal",
        frame.dialog,
      )}
    >
      <div
        ref={sheet}
        tabIndex={-1}
        className={cn(
          surface,
          "flex max-h-full min-h-0 min-w-0 flex-col outline-none",
          "opacity-0 transition-[opacity,translate] duration-150 ease-out group-open/modal:translate-0 group-open/modal:opacity-100",
          frame.sheet,
        )}
      >
        <div className="flex items-start gap-4 border-b border-line py-3 pr-2.5 pl-4 md:pl-5">
          <div className="min-w-0 flex-1 py-1.5">
            <h2 id={`${id}title`} className="text-xl">
              {view.title}
            </h2>
            {view.description && (
              <p id={`${id}description`} className="mt-1 text-sm text-muted">
                {view.description}
              </p>
            )}
          </div>
          <IconButton label="Close" icon={X} tooltip={false} onClick={onClose} />
        </div>
        <div
          key={visits}
          className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain [--table-top:0px]"
        >
          {view.children}
        </div>
        {view.footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] max-md:*:grow md:px-5">
            {view.footer}
          </div>
        )}
      </div>
      {open && <Toaster />}
    </dialog>
  );
}

export interface DialogProps extends ModalProps {
  size?: "sm" | "md";
}

/** A short, focused question or form in the middle of the window. */
export function Dialog({ size = "md", children, ...rest }: DialogProps) {
  return (
    <Modal
      {...rest}
      frame={{
        dialog: "items-center justify-center p-3.5 md:p-6",
        sheet: cn(
          "w-full rounded-md translate-y-2 starting:group-open/modal:translate-y-2 starting:group-open/modal:opacity-0",
          size === "sm" ? "max-w-md" : "max-w-xl",
        ),
      }}
    >
      <div className="px-4 py-4 md:px-5">{children}</div>
    </Modal>
  );
}

export interface DrawerProps extends ModalProps {
  size?: "md" | "lg";
}

/**
 * The full record behind a row or a ticket, beside the list it came from. On a phone it fills the
 * screen. It adds no padding, so tables and threads can run edge to edge.
 */
export function Drawer({ size = "md", ...rest }: DrawerProps) {
  return (
    <Modal
      {...rest}
      frame={{
        dialog: "justify-end",
        sheet: cn(
          "h-full w-full translate-x-8 starting:group-open/modal:translate-x-8 starting:group-open/modal:opacity-0",
          size === "md" ? "md:max-w-[30rem]" : "md:max-w-[44rem]",
        ),
      }}
    />
  );
}

/** A short list of choices rising from the bottom edge of a phone. Dark, because it is part of the console. */
export function BottomSheet(props: ModalProps) {
  return (
    <Modal
      {...props}
      surface="surface-console"
      frame={{
        dialog: "items-end",
        sheet:
          "max-h-[85dvh] w-full border-t border-edge translate-y-10 starting:group-open/modal:translate-y-10 starting:group-open/modal:opacity-0",
      }}
    />
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  /** The question: "Reset the demo?" */
  title: string;
  /** What will change, and what will not. */
  children: ReactNode;
  /** Repeats the verb of the button that asked: "Reset demo". */
  confirmLabel: string;
  cancelLabel?: string;
  /** Marks a change that cannot be undone. */
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Asks once before something that is hard to take back. Focus starts on the safe answer. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Keep it",
  danger = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      initialFocus={cancel}
      footer={
        <>
          <Button ref={cancel} onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
