import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";

export { PaneBody, type PaneBodyProps } from "./pane-body";

export interface PageProps {
  /**
   * From 1024px up, fits the page to the window so that each pane scrolls on its own. For screens with a list beside a
   * detail. Without it the page scrolls as one, which suits long documents.
   */
  fill?: boolean;
  children: ReactNode;
}

/** The outermost element of a screen: a PageHeader, then a Pane or a PaneGrid that takes the rest of the window. */
export function Page({ fill = false, children }: PageProps) {
  return (
    <div
      data-fill={fill || undefined}
      className={cn(
        "group/page flex min-h-[calc(100dvh-var(--shell-top)-var(--shell-bottom))] flex-col",
        // Clipped, so that nothing inside can make the window scroll as well as the panes.
        fill && "lg:relative lg:h-[calc(100dvh-var(--shell-top))] lg:overflow-clip",
      )}
    >
      {children}
    </div>
  );
}

export interface PageHeaderProps {
  /** The page's only h1. */
  title: string;
  /** One sentence on what the page is for. */
  description?: ReactNode;
  /** Buttons, on the right on a desktop and on their own line on a phone. */
  actions?: ReactNode;
}

/** Sits on the graphite frame, above the panes. */
export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-gutter py-3 lg:min-h-15">
      <div className="min-w-0 flex-1 basis-60">
        <h1 className="text-xl font-semibold">{title}</h1>
        {description ? <p className="max-w-[80ch] text-sm text-pretty text-ink-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export interface PaneGridProps {
  /**
   * `grid-template-columns` from 1024px up: "minmax(0, 1fr) 340px". Below that the panes stack. Give every column a
   * size: a pane never asks for the width of its content.
   */
  columns: string;
  children: ReactNode;
  className?: string;
}

/** Panes side by side with one hairline between them. A sheet itself, so that the hairline matches the panes. */
export function PaneGrid({ columns, children, className }: PaneGridProps) {
  return (
    <div
      className={cn(
        "sheet grid flex-1 grid-cols-[minmax(0,1fr)] *:border-line *:not-first:border-t",
        "lg:min-h-0 lg:grid-cols-(--pane-columns) lg:*:not-first:border-t-0 lg:*:not-first:border-l",
        className,
      )}
      style={{ "--pane-columns": columns } as CSSProperties}
    >
      {children}
    </div>
  );
}

export interface PaneProps extends ComponentProps<"section"> {
  /** The accessible name, when no heading inside names it. */
  label?: string;
}

/**
 * A surface for data. Graphite, or white with the light panels setting. What is inside can respond to the pane's own
 * width with `@medium/pane:` (560px and up) and `@wide/pane:` (760px and up).
 */
export function Pane({ label, className, ...rest }: PaneProps) {
  return (
    <section
      aria-label={label}
      className={cn("sheet @container/pane flex min-w-0 flex-1 flex-col lg:min-h-0", className)}
      {...rest}
    />
  );
}

export interface PaneHeaderProps {
  title: ReactNode;
  /** Quiet text after the title: a count, a period. */
  note?: ReactNode;
  /** Filters or buttons on the right. */
  actions?: ReactNode;
  className?: string;
}

export function PaneHeader({ title, note, actions, className }: PaneHeaderProps) {
  return (
    // Actions that do not fit beside the title drop to a line of their own and start at the left.
    <div
      className={cn(
        "flex min-h-11.5 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-gutter py-1.5",
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {note ? <span className="text-sm text-ink-2">{note}</span> : null}
      </div>
      {actions ? <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export interface PaneSectionProps extends Omit<ComponentProps<"section">, "title"> {
  title: ReactNode;
  /** Quiet text after the title. */
  note?: ReactNode;
  actions?: ReactNode;
}

/** One titled part of a longer pane or drawer. Parts after the first are divided by a hairline. */
export function PaneSection({ title, note, actions, children, className, ...rest }: PaneSectionProps) {
  return (
    <section className={cn("not-first:mt-5 not-first:border-t not-first:border-line not-first:pt-5", className)} {...rest}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h3 className="text-base font-semibold">{title}</h3>
          {note ? <span className="text-sm text-ink-2">{note}</span> : null}
        </div>
        {actions ? <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}
