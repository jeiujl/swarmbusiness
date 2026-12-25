import {
  Baby,
  Coffee,
  Dumbbell,
  type LucideIcon,
  Pill,
  ShoppingBasket,
  Stethoscope,
  WashingMachine,
} from "lucide-react";
import type { CategoryId, UseId } from "@/lib/types";
import { cn } from "./cn";

/**
 * One drawn mark per spending category, used on the map, in legends and in tables.
 * Shape carries the category so colour stays free to mean opportunity.
 *
 * Each path is centred on 0,0 and fits a 10 × 10 box.
 */
export const CATEGORY_MARKS: Record<CategoryId, string> = {
  /* square */
  groceries: "M-4 -4H4V4H-4Z",
  /* circle */
  restaurants: "M4.5 0A4.5 4.5 0 1 1 -4.5 0A4.5 4.5 0 1 1 4.5 0Z",
  /* triangle */
  fitness: "M0 -4.8L4.9 3.9H-4.9Z",
  /* cross */
  clinics: "M-1.7 -4.6H1.7V-1.7H4.6V1.7H1.7V4.6H-1.7V1.7H-4.6V-1.7H-1.7Z",
  /* diamond */
  laundry: "M0 -5.2L5.2 0L0 5.2L-5.2 0Z",
  /* hexagon */
  pharmacy: "M-2.5 -4.4H2.5L5 0L2.5 4.4H-2.5L-5 0Z",
  /* half moon */
  childcare: "M-4.8 -1.6H4.8A4.8 4.8 0 0 1 -4.8 -1.6Z",
};

export function CategoryMark({
  category,
  size = 10,
  hollow = false,
  className,
}: {
  category: CategoryId;
  size?: number;
  hollow?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="-6 -6 12 12"
      width={size * 1.2}
      height={size * 1.2}
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <path
        d={CATEGORY_MARKS[category]}
        fill={hollow ? "none" : "currentColor"}
        stroke={hollow ? "currentColor" : "none"}
        strokeWidth={hollow ? 1.3 : undefined}
      />
    </svg>
  );
}

const USE_ICONS: Record<UseId, LucideIcon> = {
  coffee: Coffee,
  gym: Dumbbell,
  grocery: ShoppingBasket,
  clinic: Stethoscope,
  laundromat: WashingMachine,
  pharmacy: Pill,
  childcare: Baby,
};

/** Pictogram for a business type the simulator can test. */
export function UseIcon({
  use,
  size = 16,
  className,
}: {
  use: UseId;
  size?: number;
  className?: string;
}) {
  const Icon = USE_ICONS[use];
  return (
    <Icon
      size={size}
      strokeWidth={1.6}
      aria-hidden="true"
      className={cn("shrink-0", className)}
    />
  );
}
