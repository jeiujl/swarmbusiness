import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/cn";
import { WRAP } from "./wrap";
import "./landing.css";

/** One band of the page. Bands alternate between paper and fog; nothing else separates them. */
export function Section({ fog, className, children, ...rest }: { fog?: boolean } & ComponentPropsWithoutRef<"section">) {
  return (
    <section className={cn("landing-band py-24 md:py-36", fog && "bg-fog", className)} {...rest}>
      <div className={WRAP}>{children}</div>
    </section>
  );
}
