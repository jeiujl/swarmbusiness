import clsx from "clsx";
import { Quoted } from "@/components/ui";

/** What they wrote for a line. A line someone added by hand has no words of theirs, and says so. */
export const Words = ({ title, className, children }: { title?: string; className?: string; children: string }) =>
  children ? (
    <Quoted title={title} className={className}>
      {children}
    </Quoted>
  ) : (
    <span className={clsx("text-ink-2", className)}>Added by hand</span>
  );
