import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type Look = "primary" | "secondary" | "quiet";
type Size = "md" | "sm";

const LOOKS: Record<Look, string> = {
  primary: "bg-ink text-sheet hover:bg-ink-deep disabled:bg-graphite",
  secondary: "border border-edge bg-sheet text-soot hover:border-soot disabled:text-graphite",
  quiet: "text-ink underline decoration-ink/35 underline-offset-4 hover:decoration-ink disabled:text-graphite",
};

const SIZES: Record<Size, Record<"box" | "text", string>> = {
  md: { box: "min-h-11 px-4 text-base", text: "min-h-11 text-base" },
  sm: { box: "min-h-9 px-3 text-sm", text: "min-h-9 text-sm" },
};

export function buttonClass({ look = "secondary", size = "md" }: { look?: Look; size?: Size } = {}): string {
  const shape = look === "quiet" ? SIZES[size].text : SIZES[size].box;
  return `inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors duration-150 disabled:cursor-not-allowed ${shape} ${LOOKS[look]}`;
}

export function Button({
  look,
  size,
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { look?: Look; size?: Size }) {
  return <button type={type} className={`${buttonClass({ look, size })} ${className}`} {...props} />;
}

export function LinkButton({
  look,
  size,
  className = "",
  ...props
}: ComponentProps<typeof Link> & { look?: Look; size?: Size }) {
  return <Link className={`${buttonClass({ look, size })} ${className}`} {...props} />;
}
