import { Car, House, type LucideIcon, Scale, SprayCan, Syringe } from "lucide-react";
import type { VerticalIcon as IconName } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<IconName, LucideIcon> = {
  roof: House,
  syringe: Syringe,
  scale: Scale,
  car: Car,
  spray: SprayCan,
};

export function VerticalIcon({ icon, className }: { icon: IconName; className?: string }) {
  const Icon = ICONS[icon];
  return <Icon aria-hidden className={cn("size-4 shrink-0", className)} strokeWidth={1.75} />;
}
