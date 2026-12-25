import Link from "next/link";
import type { ComponentProps } from "react";
import { Icon, type IconName } from "./icons";

export type ButtonLook = "primary" | "secondary" | "quiet";
export type ButtonSize = "md" | "sm";

const LOOKS: Record<ButtonLook, string> = {
  primary: "bg-ink text-sheet hover:bg-ink-deep disabled:bg-well disabled:text-graphite",
  secondary: "border border-edge bg-sheet text-soot hover:border-soot active:bg-well disabled:text-graphite",
  quiet: "text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-ink disabled:text-graphite",
};

/** Small on a desk, never smaller than a fingertip on a touch screen. */
const SIZES: Record<ButtonSize, string> = {
  md: "min-h-11 text-base",
  sm: "min-h-9 text-sm pointer-coarse:min-h-11",
};

function buttonClass({ look = "secondary", size = "md" }: { look?: ButtonLook; size?: ButtonSize } = {}): string {
  const padding = look === "quiet" ? "" : size === "md" ? "px-4" : "px-3";
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium transition-colors duration-150 disabled:cursor-not-allowed ${padding} ${SIZES[size]} ${LOOKS[look]}`;
}

const PRESSED = "aria-pressed:border-ink aria-pressed:bg-wash aria-pressed:text-ink-deep";

export function Button({
  look,
  size,
  pressed,
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & {
  look?: ButtonLook;
  size?: ButtonSize;
  /** For a button that turns something on and off. Leave it out for all others. */
  pressed?: boolean;
}) {
  const state = pressed === undefined ? "" : PRESSED;
  return (
    <button type={type} aria-pressed={pressed} className={`${buttonClass({ look, size })} ${state} ${className}`} {...props} />
  );
}

export function LinkButton({
  look,
  size,
  className = "",
  ...props
}: ComponentProps<typeof Link> & { look?: ButtonLook; size?: ButtonSize }) {
  return <Link className={`${buttonClass({ look, size })} ${className}`} {...props} />;
}

/** A square button with a picture instead of words. `label` is what it does. */
export function IconButton({
  icon,
  label,
  look = "secondary",
  className = "",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  icon: IconName;
  label: string;
  look?: "primary" | "secondary" | "plain";
}) {
  const colours = look === "plain" ? "text-soot hover:bg-well" : LOOKS[look];
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-9 shrink-0 place-items-center rounded-md transition-colors duration-150 disabled:cursor-not-allowed pointer-coarse:size-11 ${colours} ${className}`}
      {...props}
    >
      <Icon name={icon} />
    </button>
  );
}

/** Shows one of two labels without the button changing width. */
export function SwapLabel({ label, other, swapped }: { label: string; other: string; swapped: boolean }) {
  return (
    <span className="grid">
      <span className={`col-start-1 row-start-1 ${swapped ? "invisible" : ""}`}>{label}</span>
      <span className={`col-start-1 row-start-1 ${swapped ? "" : "invisible"}`}>{other}</span>
    </span>
  );
}
