import clsx from "clsx";
import { Children, type ReactNode } from "react";

/**
 * Names and values: the header of an order, the details of an item. As a row the
 * name sits above its value and pairs wrap; as a list each pair takes one line.
 */
export function Facts({
  layout = "row",
  children,
  className,
}: {
  layout?: "row" | "list";
  children: ReactNode;
  className?: string;
}) {
  return (
    <dl
      data-layout={layout}
      className={clsx(
        "group/facts",
        layout === "row" ? "flex flex-wrap gap-x-8 gap-y-3" : "divide-y divide-line",
        className,
      )}
    >
      {children}
    </dl>
  );
}

export function Fact({
  label,
  children,
  numeric = false,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  /** Lines the value up on the right in a list. */
  numeric?: boolean;
  className?: string;
}) {
  const empty = Children.toArray(children).length === 0;
  return (
    <div
      className={clsx(
        "min-w-0 group-data-[layout=list]/facts:flex group-data-[layout=list]/facts:justify-between group-data-[layout=list]/facts:gap-6 group-data-[layout=list]/facts:py-2",
        className,
      )}
    >
      <dt className="shrink-0 text-small text-ink-3">{label}</dt>
      <dd
        className={clsx(
          "min-w-0 text-body break-words group-data-[layout=list]/facts:text-right",
          numeric && "text-right",
          empty && "text-ink-3",
        )}
      >
        {empty ? "None" : children}
      </dd>
    </div>
  );
}

/** A value that changed: the old one struck through, then the new one. */
export function Change({
  from,
  to,
  className,
}: {
  from: ReactNode;
  to: ReactNode;
  className?: string;
}) {
  return (
    <span className={clsx("inline-flex flex-wrap items-baseline gap-x-2", className)}>
      <del className="text-ink-3 decoration-ink-3">
        <span className="sr-only">Was </span>
        {from}
      </del>
      <ins className="font-medium no-underline">
        <span className="sr-only">, now </span>
        {to}
      </ins>
    </span>
  );
}
