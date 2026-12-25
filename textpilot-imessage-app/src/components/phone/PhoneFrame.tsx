// STUB
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function PhoneFrame({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div className={cn("h-[780px] w-[374px] overflow-hidden rounded-[66px] border-[12px] border-black", className)}>{children}</div>
  );
}
