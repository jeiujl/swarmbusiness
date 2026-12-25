import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { Display } from "./display";
import { Rule } from "./rule";

interface SectionProps {
  id: string;
  titleId: string;
  children: ReactNode;
  className?: string;
}

/** Page section: top rule, gutter and vertical rhythm. */
export function Section({ id, titleId, children, className }: SectionProps) {
  return (
    <section id={id} aria-labelledby={titleId} className={cx("page", className)}>
      <Rule />
      <div className="pt-[clamp(3.5rem,8vw,8rem)] pb-[clamp(5rem,11vw,11rem)]">{children}</div>
    </section>
  );
}

interface SectionHeadProps {
  titleId: string;
  lines: readonly string[];
  children?: ReactNode;
}

/** Section title on the left, one short paragraph hung at its foot on the right. */
export function SectionHead({ titleId, lines, children }: SectionHeadProps) {
  return (
    <div className="grid gap-x-8 gap-y-7 lg:grid-cols-12 lg:items-end">
      <Display id={titleId} lines={lines} className="lg:col-span-8" />
      {children ? (
        <div className="max-w-[34rem] text-lede text-ink-2 lg:col-span-4 lg:pb-[0.5em]">
          {children}
        </div>
      ) : null}
    </div>
  );
}
