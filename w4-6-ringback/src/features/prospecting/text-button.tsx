import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Something small to do in the middle of a line, where a real button would be too loud. */
export function TextButton({ className, ...rest }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "tap-target font-medium whitespace-nowrap text-hivis-700 underline underline-offset-2",
        className,
      )}
      {...rest}
    />
  );
}
