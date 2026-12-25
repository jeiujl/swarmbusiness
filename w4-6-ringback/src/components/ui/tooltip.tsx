"use client";

import { cloneElement, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { place, raise } from "./place";

const DELAY_MS = 350;

export interface TooltipProps {
  /** One short phrase. Anything longer belongs on the page. */
  label: string;
  side?: "top" | "bottom";
  /** Set to false when the label only repeats the control's own name. */
  describes?: boolean;
  /** One focusable element. */
  children: ReactElement<{ "aria-describedby"?: string }>;
}

/**
 * A name or a short fact shown on hover and keyboard focus. Touch screens never see it, so nothing
 * can depend on it.
 */
export function Tooltip({ label, side = "top", describes = true, children }: TooltipProps) {
  const id = useId();
  const [anchor, setAnchor] = useState<Element | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hide = () => {
    clearTimeout(timer.current);
    setAnchor(null);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <>
      <span
        className="contents"
        onPointerEnter={(event) => {
          if (event.pointerType === "touch") return;
          const target = event.currentTarget.firstElementChild;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setAnchor(target), DELAY_MS);
        }}
        onPointerLeave={hide}
        onPointerDown={hide}
        onFocus={(event) => {
          if (event.target.matches(":focus-visible"))
            setAnchor(event.currentTarget.firstElementChild);
        }}
        onBlur={hide}
      >
        {describes && anchor ? cloneElement(children, { "aria-describedby": id }) : children}
      </span>
      {anchor && <Bubble id={id} label={label} side={side} anchor={anchor} onDismiss={hide} />}
    </>
  );
}

function Bubble({
  id,
  label,
  side,
  anchor,
  onDismiss,
}: {
  id: string;
  label: string;
  side: "top" | "bottom";
  anchor: Element;
  onDismiss: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!ref.current) return;
    raise(ref.current);
    place(ref.current, anchor, { side, align: "center", gap: 8 });
  }, [anchor, side, label]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onDismiss, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onDismiss, true);
    };
  }, [onDismiss]);

  return (
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className="pointer-events-none fixed inset-auto z-50 m-0 max-w-64 rounded-sm border border-navy-700 bg-handset px-2.5 py-1.5 text-xs text-white"
    >
      {label}
    </div>
  );
}
