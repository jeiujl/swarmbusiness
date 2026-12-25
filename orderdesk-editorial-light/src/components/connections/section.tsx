import type { ReactNode } from "react";

/** One part of the page. The address of the page can point at it: /connections#errors */
export function Section({
  id,
  title,
  lead,
  action,
  children,
}: {
  id: string;
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mt-14 scroll-mt-6 border-t border-line pt-8">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-heading font-semibold">
            {title}
          </h2>
          {lead ? <p className="mt-1.5 max-w-[72ch] text-body text-pretty text-ink-2">{lead}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export const linkClass = "font-medium text-carbon underline-offset-2 hover:underline";

/** A link to a page of somebody else's. */
export const Outside = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={linkClass}>
    {children}
    <span className="sr-only"> (opens in a new tab)</span>
  </a>
);
