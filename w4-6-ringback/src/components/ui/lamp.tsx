import { cn } from "@/lib/cn";
import type { LampTone } from "@/lib/labels";

const COLOUR: Record<Exclude<LampTone, "off">, string> = {
  red: "[--lamp:var(--color-lamp-red)]",
  amber: "[--lamp:var(--color-lamp-amber)]",
  green: "[--lamp:var(--color-lamp-green)]",
  blue: "[--lamp:var(--color-lamp-blue)]",
};

const SIZE = {
  sm: "size-2",
  md: "size-3",
  lg: "size-4.5",
  xl: "size-6",
} as const;

export interface LampProps {
  /** "off" is a hollow ring. */
  tone: LampTone;
  size?: keyof typeof SIZE;
  /** Pulses. Only for the one thing happening right now. */
  live?: boolean;
  className?: string;
}

/** A status light. It says nothing to a screen reader, so the word for it always goes alongside. */
export function Lamp({ tone, size = "md", live = false, className }: LampProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "lamp",
        SIZE[size],
        tone === "off" ? "lamp-unlit" : ["lamp-lit", COLOUR[tone]],
        live && "lamp-live",
        className,
      )}
    />
  );
}
