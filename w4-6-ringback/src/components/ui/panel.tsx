import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type PanelProps = ComponentProps<"section">;

/**
 * A sheet of white work paper. Everything anybody reads or edits sits on one. It adds no padding, so
 * tables and lanes can run edge to edge; wrap plain content in PanelBody.
 */
export function Panel({ className, ...rest }: PanelProps) {
  return (
    <section
      className={cn("surface-paper flex min-w-0 flex-col rounded-md", className)}
      {...rest}
    />
  );
}

export interface PanelHeaderProps {
  title: ReactNode;
  /** Ties the panel to its heading: pass the same id as the Panel's `aria-labelledby`. */
  id?: string;
  /** One line under the title. */
  description?: ReactNode;
  /** Sits before the title, usually a Lamp. */
  lead?: ReactNode;
  /** Right-hand side: a count, a job number, a control. */
  children?: ReactNode;
  /** Heading level. Panels inside a panel use 3. */
  level?: 2 | 3;
  className?: string;
}

export function PanelHeader({
  title,
  id,
  description,
  lead,
  children,
  level = 2,
  className,
}: PanelHeaderProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div
      className={cn(
        "flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-2.5",
        className,
      )}
    >
      <div className="min-w-0">
        <Heading id={id} className="flex items-center gap-2.5 text-xl">
          {lead}
          {title}
        </Heading>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  );
}

export function PanelBody({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cn("p-4", className)} {...rest} />;
}

/** A job or call number, the way it is printed in the corner of a form. */
export function PanelNumber({ children }: { children: ReactNode }) {
  return <span className="font-mono text-xs text-muted">{children}</span>;
}

/** How many of something, beside a panel title. */
export function PanelCount({ children }: { children: ReactNode }) {
  return <span className="font-display text-xl leading-none font-bold">{children}</span>;
}
