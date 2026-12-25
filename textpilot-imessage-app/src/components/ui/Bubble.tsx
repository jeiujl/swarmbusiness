import type { ComponentPropsWithoutRef, ElementType } from "react";
import type { BubbleSide } from "@/lib/bubble";
import { cn } from "@/lib/cn";

/**
 * blue: sent by the visitor. gray: from TextPilot.
 * tint: a text that hasn't been sent yet. Render it as a button; tapping sends it.
 */
export type BubbleTone = "blue" | "gray" | "tint";

type BubbleProps<T extends ElementType> = {
  as?: T;
  side?: BubbleSide;
  tone?: BubbleTone;
  tail?: boolean;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "side" | "tone">;

export function Bubble<T extends ElementType = "div">({
  as,
  side = "right",
  tone = "blue",
  tail = tone !== "tint",
  className,
  ...rest
}: BubbleProps<T>) {
  const Tag: ElementType = as ?? "div";
  return (
    <Tag
      className={cn("bubble", className)}
      data-side={side}
      data-tone={tone}
      data-tail={tail}
      {...(Tag === "button" ? { type: "button" } : null)}
      {...rest}
    />
  );
}
