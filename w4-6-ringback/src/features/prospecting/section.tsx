import { useId } from "react";
import type { ReactNode } from "react";

export interface SectionProps {
  title: string;
  /** Across from the title. The line keeps its height without it. */
  aside?: ReactNode;
  children: ReactNode;
}

/** One question about the shop and its answer. */
export function Section({ title, aside, children }: SectionProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="border-t border-line px-4 pt-4 pb-4 first:border-t-0 md:px-5"
    >
      <div className="mb-2 flex min-h-6 items-center justify-between gap-3">
        <h3 id={id} className="text-lg">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
