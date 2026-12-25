import type { ReactNode } from "react";
import { SimulationNote } from "@/components/phone/simulation-note";
import { cn } from "@/lib/cn";

/** A piece of a conversation, the way it looks on a phone. Carries the label every conversation needs. */
export function PhoneScreen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-md border border-edge bg-white", className)}>
      <div className="flex flex-col gap-2.5 bg-steel-50 px-3 py-3.5">{children}</div>
      <SimulationNote />
    </div>
  );
}
