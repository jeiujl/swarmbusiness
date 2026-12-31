import clsx from "clsx";
import type { ReactNode } from "react";

/** Standard page frame: title on the left, actions on the right, then content. */
export function Page({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("mx-auto w-full max-w-[1360px] px-5 pt-8 pb-16 sm:px-8 lg:px-10 print:p-0", className)}>
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-title font-semibold text-balance">{title}</h1>
          {description ? (
            <p className="mt-1.5 max-w-[68ch] text-body text-pretty text-ink-2">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      <div className="mt-7">{children}</div>
    </div>
  );
}

/** A bordered region. Hairline only: panels sit flat, paper is what floats. */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-panel border border-line bg-paper", className)}>
      {children}
    </section>
  );
}

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col items-start gap-3 px-6 py-12", className)}>
      <p className="text-heading font-semibold">{title}</p>
      {children ? <div className="max-w-[56ch] text-body text-ink-2">{children}</div> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
