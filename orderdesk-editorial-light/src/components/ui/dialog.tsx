"use client";

import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { useSettling } from "@/lib/settling";
import { IconButton } from "./button";

/** Where people write something that would be a loss. Words to search by are not. */
const TEXT = "textarea, input:not([type=radio], [type=checkbox], [type=file], [type=search], [role=combobox])";
const FIELDS = "input:not([type=hidden]), select, textarea, button, a[href]";

/** Focus goes to [data-autofocus], else to the first control in the body, else to Close. */
function focusFirst(dialog: HTMLDialogElement) {
  const target =
    dialog.querySelector<HTMLElement>("[data-autofocus]") ??
    dialog.querySelector<HTMLElement>(`[data-dialog-body] :is(${FIELDS}):not(:disabled)`);
  target?.focus();
}

/** Opens and closes a native dialog, which traps focus, answers Escape and makes the page inert. */
export function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      dialog.showModal();
      focusFirst(dialog);
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);
  // Closing gives the keyboard back. One that is taken off the page while open does not, so this does.
  useEffect(
    () => () => {
      const from = opener.current;
      if (document.activeElement === document.body && from instanceof HTMLElement) from.focus({ preventScroll: true });
    },
    [],
  );
  return ref;
}

/** Closes on a click that began and ended on the backdrop, never on a drag that slipped out. */
export function useBackdrop(onClose: () => void): Pick<ComponentProps<"dialog">, "onPointerDown" | "onClick"> {
  const began = useRef(false);
  return {
    onPointerDown: (event) => {
      began.current = event.target === event.currentTarget;
    },
    onClick: (event) => {
      if (began.current && event.target === event.currentTarget) onClose();
      began.current = false;
    },
  };
}

/**
 * A centred dialog for a short task or a question. Its content starts fresh every
 * time it opens. A click beside it closes it, until something was written in it.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = "sm",
  onLeave,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  width?: "sm" | "md" | "lg";
  /**
   * Something in it would be lost. Escape and Close then ask here instead of
   * closing, and a click beside it does nothing.
   */
  onLeave?: () => void;
}) {
  const id = useId();
  const ref = useModal(open);
  const typed = useRef(false);
  useEffect(() => {
    typed.current = false;
  }, [open]);
  const backdrop = useBackdrop(() => {
    if (!onLeave && !typed.current) onClose();
  });
  // Its backdrop now lies over the button that opened it.
  const settling = useSettling(open);
  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-about` : undefined}
      onClose={(event) => {
        // A nested dialog's close event bubbles in React's tree.
        if (event.target === event.currentTarget) onClose();
      }}
      {...backdrop}
      {...settling}
      onInput={(event) => {
        if ((event.target as Element).matches(TEXT)) typed.current = true;
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !onLeave || event.defaultPrevented) return;
        event.preventDefault();
        onLeave();
      }}
      className={clsx(
        "m-auto max-h-[min(720px,calc(100dvh-3rem))] w-[calc(100vw-2rem)] rounded-panel bg-paper text-ink shadow-pop",
        "backdrop:bg-ink/20 open:flex open:animate-pop open:flex-col",
        "max-sm:mb-4 max-sm:max-h-[calc(100dvh-2rem)]",
        { sm: "max-w-[460px]", md: "max-w-[640px]", lg: "max-w-[920px]" }[width],
      )}
    >
      {open ? (
        <>
          <header className="flex items-start justify-between gap-4 px-6 pt-5 max-sm:px-5">
            <div className="min-w-0">
              <h2 id={`${id}-title`} className="text-heading font-semibold text-balance">
                {title}
              </h2>
              {description ? (
                <p id={`${id}-about`} className="mt-1 text-body text-pretty text-ink-2">
                  {description}
                </p>
              ) : null}
            </div>
            <IconButton
              label="Close"
              icon={<X className="size-4" />}
              onClick={onLeave ?? onClose}
              className="-mt-1 -mr-2"
            />
          </header>
          <div data-dialog-body className="min-h-0 flex-1 overflow-y-auto px-6 py-5 focus-visible:-outline-offset-2 max-sm:px-5">
            {children}
          </div>
          {footer ? (
            <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-6 py-4 max-sm:px-5">
              {footer}
            </footer>
          ) : null}
        </>
      ) : null}
    </dialog>
  );
}
