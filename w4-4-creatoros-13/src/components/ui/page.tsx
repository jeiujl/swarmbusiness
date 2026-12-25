import type { ReactNode } from "react";
import { FLOW, NAV } from "@/lib/nav";

/** The title of a page, with its one-sentence promise. Reads both from the nav. */
export function PageHeader({
  href,
  title,
  summary,
  children,
}: {
  /** The page's path in `lib/nav.ts`. */
  href?: string;
  title?: string;
  summary?: ReactNode;
  /** Buttons that act on the whole page. */
  children?: ReactNode;
}) {
  const item = NAV.find((entry) => entry.href === href);
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div className="min-w-0">
        {/* The step runs into the title, so a long title wraps under both. */}
        <div className="text-3xl text-balance lg:text-4xl">
          {item?.step && (
            <span className="mr-3 text-sm text-graphite tabular-nums lg:hidden">
              {item.step} of {FLOW.length}
            </span>
          )}
          <h1 className="inline text-3xl lg:text-4xl">{title ?? item?.label}</h1>
        </div>
        <p className="mt-2 max-w-[38rem] text-lg text-graphite">{summary ?? item?.summary}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** One part of a page. `summary` is a sentence for people who don't know the word in the title. */
export function Section({
  title,
  summary,
  actions,
  children,
  id,
}: {
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section id={id}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-2xl">{title}</h2>
          {summary && <p className="mt-1 max-w-[38rem] text-graphite">{summary}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * The page under its header. An `aside` (usually a phone) sits to the right and
 * stays in view while the page scrolls, unless the window is too short to show
 * all of it. On narrower screens it comes after the main column.
 */
export function PageLayout({ aside, children }: { aside?: ReactNode; children: ReactNode }) {
  if (!aside) return <div className="mt-9 space-y-12">{children}</div>;
  return (
    <div className="mt-9 grid gap-x-10 gap-y-12 xl:grid-cols-[minmax(0,1fr)_21rem] min-[90rem]:gap-x-14">
      <div className="min-w-0 space-y-12">{children}</div>
      <div className="xl:self-start xl:[@media(min-height:46rem)]:sticky xl:[@media(min-height:46rem)]:top-24">{aside}</div>
    </div>
  );
}

/** What to do when there is nothing to show yet: what to paste, and where. */
export function EmptyState({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-sm border border-rule bg-sheet p-5 sm:px-7 sm:py-6">
      <div className="border-l-2 border-ink pl-5">
        <h3 className="text-xl">{title}</h3>
        <div className="mt-1 max-w-[34rem] text-graphite">{children}</div>
        {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
