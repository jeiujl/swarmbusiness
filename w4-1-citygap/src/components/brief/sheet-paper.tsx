import type { ReactNode } from "react";
import { cn } from "@/components/ui";
import { PrintPage } from "./print-page";

/** A blank Letter page. Stays light at night, like paper. */
export function SheetPaper({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      {/* With the 3 mm of padding below this makes the usual 10 mm. The pencil ring needs the 3 mm. */}
      <PrintPage rules="margin: 7mm" />
      <article
        aria-label={label}
        data-theme="day"
        className={cn(
          "@container mx-auto flex w-full max-w-204 flex-col border border-rule bg-raised p-4 text-ink shadow-lift",
          "sm:min-h-264 sm:p-7.5 xl:p-9.5",
          "print:min-h-[99vh] print:max-w-none print:border-0 print:bg-transparent print:p-[3mm] print:shadow-none",
        )}
      >
        {children}
      </article>
    </>
  );
}
