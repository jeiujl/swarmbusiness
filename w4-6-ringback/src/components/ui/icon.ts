import type { ComponentType } from "react";

/** Any lucide icon, or a drawing of our own that takes a class name. */
export type IconComponent = ComponentType<{
  className?: string;
  strokeWidth?: number | string;
  "aria-hidden"?: boolean | "true" | "false";
}>;
