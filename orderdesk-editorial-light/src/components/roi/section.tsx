import { useId, type ReactNode } from "react";

/** The page's two columns: words and figures on the left, what they come from on the right. */
export const SPLIT = "grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]";

/** A part of the page with its own heading, ruled off from the one above. */
export function Section({
  id,
  title,
  badge,
  lead,
  children,
}: {
  /** So that a button elsewhere on the page can lead here. */
  id?: string;
  title: string;
  /** Beside the title, for what must not be missed about everything under it. */
  badge?: ReactNode;
  /** What this part answers, and what to make of it. */
  lead?: ReactNode;
  children: ReactNode;
}) {
  const heading = useId();
  return (
    <section id={id} aria-labelledby={heading} className="mt-14 scroll-mt-6 border-t border-line pt-8">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id={heading} className="text-heading font-semibold">
          {title}
        </h2>
        {badge}
      </div>
      {lead ? <p className="mt-1.5 max-w-[72ch] text-body text-pretty text-ink-2">{lead}</p> : null}
      <div className="@container mt-6">{children}</div>
    </section>
  );
}

/** A line of a statement: what it is, how to read it, and the figure. */
export function FigureRow({
  label,
  value,
  children,
}: {
  label: string;
  value: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 border-t border-line py-3">
      <dt className="text-body font-medium">{label}</dt>
      <dd className="text-right text-lead font-medium">{value}</dd>
      {children ? <dd className="col-span-2 mt-0.5 max-w-[60ch] text-small text-pretty text-ink-2">{children}</dd> : null}
    </div>
  );
}

/** A row of controls that may scroll sideways on a phone, with room for the focus ring at its edges. */
export const SCROLL_ROW = "-m-1 max-w-[calc(100%+0.5rem)] overflow-x-auto p-1";
