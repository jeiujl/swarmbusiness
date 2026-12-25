"use client";

import type { ComponentPropsWithoutRef, MouseEvent } from "react";
import { flushSync } from "react-dom";
import { isSmallScreen, showThread } from "@/lib/sim/page";
import { sim, useSim } from "@/lib/sim/store";

type Props = { typing?: boolean } & Omit<ComponentPropsWithoutRef<"button">, "type" | "onClick">;

/**
 * Brings the live thread on screen, wherever it is right now, with the cursor in
 * it. On a phone that also brings the keyboard up, over half of what there is to
 * read, so there it only happens when `typing` is what was asked for.
 */
export function OpenThread({ typing, ...rest }: Props) {
  const open = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    // iOS wants the focus during the tap itself, so the thread has to be there already.
    flushSync(showThread);
    const small = isSmallScreen();
    if (small && !typing) return;
    const thread = small ? "immersive" : sim().dock ? "dock" : "phone";
    document.querySelector<HTMLElement>(`[data-testid="${thread}"] textarea`)?.focus({ preventScroll: true });
    if (thread === "dock") returnTo(currentTarget);
  };
  return <button type="button" onClick={open} {...rest} />;
}

/** The corner folds back into a line and hands focus to it, but until something has been texted there is no line. */
function returnTo(button: HTMLElement) {
  const stop = useSim.subscribe(({ dock }) => {
    if (dock) return;
    stop();
    requestAnimationFrame(() => {
      const now = document.activeElement;
      if (now === document.body || now?.closest("[inert]")) button.focus({ preventScroll: true });
    });
  });
}
