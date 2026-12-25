import type { ReactNode } from "react";

/** A ruled sheet with nothing drawn on it. What there is to say stands in its corner block. */
export function BlankSheet({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-90 min-w-0 flex-1 flex-col bg-paper p-4.5 max-md:p-0">
      <div className="relative flex-1 overflow-hidden border border-ink max-md:border-0">
        <svg aria-hidden="true" className="absolute inset-0 size-full">
          <defs>
            <pattern id="blank-sheet-grid" width="108" height="108" patternUnits="userSpaceOnUse">
              <path d="M108 0V108H0" fill="none" stroke="var(--line-grid)" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#blank-sheet-grid)" />
        </svg>
        <div className="absolute right-0 bottom-0 max-w-full border-t border-l border-ink bg-paper max-md:w-full max-md:border-l-0">
          {children}
        </div>
      </div>
    </div>
  );
}

/** Stands in for a page that cannot be shown: what happened, and the ways on from here. */
export function SheetMessage({
  title,
  as: Heading = "h1",
  actions,
  children,
}: {
  title: string;
  as?: "h1" | "h2";
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <BlankSheet>
      <div className="px-5 py-5 md:w-102">
        <div role="alert">
          <Heading className="text-display">{title}</Heading>
          <p className="mt-2 text-lead text-ink-2">{children}</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">{actions}</div>
      </div>
    </BlankSheet>
  );
}
