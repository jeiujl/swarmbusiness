"use client";

import type { ComponentPropsWithoutRef } from "react";
import { textFromPage } from "@/lib/sim/page";
import type { ScenarioId } from "@/lib/sim/types";
import { Bubble } from "./Bubble";

/**
 * A text that hasn't been sent yet. Tap it anywhere on the page and it flies
 * into the thread. This is the site's one way of saying "try it".
 */
export function UnsentText({
  text,
  scenario,
  children,
  onClick,
  ...rest
}: { text: string; scenario?: ScenarioId } & Omit<ComponentPropsWithoutRef<"button">, "type">) {
  return (
    <Bubble
      as="button"
      tone="tint"
      data-preset={scenario}
      onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
        onClick?.(e);
        if (!e.defaultPrevented) textFromPage(text, { el: e.currentTarget, scenario });
      }}
      {...rest}
    >
      {children ?? text}
    </Bubble>
  );
}
