import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import type { IconComponent } from "./icon";
import { Tooltip } from "./tooltip";

export interface IconButtonProps extends Omit<ComponentProps<"button">, "children" | "aria-label"> {
  /** What pressing it does. Read out by screen readers and shown on hover. */
  label: string;
  icon: IconComponent;
  /** `sm` is for the edge of a chip or a table row. The tap area is 44px either way. */
  size?: "sm" | "md";
  /** Where the hover label goes. */
  tooltip?: "top" | "bottom" | false;
}

export function IconButton({
  label,
  icon: Icon,
  size = "md",
  tooltip = "top",
  type = "button",
  className,
  ...rest
}: IconButtonProps) {
  const button = (
    <button
      type={type}
      aria-label={label}
      className={cn(
        "tap-target inline-grid shrink-0 place-items-center rounded-md text-muted transition-colors duration-100 hover:bg-hover hover:text-ink disabled:opacity-50",
        size === "md" ? "size-10" : "size-7",
        className,
      )}
      {...rest}
    >
      <Icon aria-hidden="true" strokeWidth={2} className={size === "md" ? "size-5" : "size-4"} />
    </button>
  );
  if (tooltip === false) return button;
  return (
    <Tooltip label={label} side={tooltip} describes={false}>
      {button}
    </Tooltip>
  );
}
