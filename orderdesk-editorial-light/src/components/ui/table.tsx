"use client";

import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { ComponentProps } from "react";

type Align = "left" | "right" | "center";
const ALIGN: Record<Align, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

/** Scrolls sideways inside its own box, so a wide table never scrolls the page. */
export function Table({ className, children, ...props }: ComponentProps<"table">) {
  return (
    <div className="w-full overflow-x-auto">
      <table
        className={clsx("w-full border-separate border-spacing-0 text-body", className)}
        {...props}
      >
        {children}
      </table>
    </div>
  );
}

export interface Sorting {
  /** null when the table is sorted by something else. */
  dir: "asc" | "desc" | null;
  onSort: () => void;
}

export function Th({
  align = "left",
  sort,
  className,
  children,
  ...props
}: Omit<ComponentProps<"th">, "align"> & {
  align?: Align;
  /** Makes the heading a button that sorts by this column. */
  sort?: Sorting;
}) {
  return (
    <th
      scope="col"
      aria-sort={sort?.dir ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
      className={clsx(
        "h-9 border-b border-line px-3 text-micro font-medium whitespace-nowrap text-ink-3 first:pl-4 last:pr-4",
        ALIGN[align],
        className,
      )}
      {...props}
    >
      {sort ? <SortButton sort={sort} align={align}>{children}</SortButton> : children}
    </th>
  );
}

function SortButton({
  sort: { dir, onSort },
  align,
  children,
}: Pick<ComponentProps<"button">, "children"> & { sort: Sorting; align: Align }) {
  const Icon = dir === "asc" ? ArrowUp : dir === "desc" ? ArrowDown : ChevronsUpDown;
  return (
    <button
      type="button"
      onClick={onSort}
      className={clsx(
        "group/sort -mx-1.5 inline-flex h-7 items-center gap-1 rounded-tag px-1.5 font-medium transition-colors hover:bg-well hover:text-ink touch:h-10",
        align === "right" && "flex-row-reverse",
        dir && "text-ink",
      )}
    >
      {children}
      <Icon
        aria-hidden="true"
        className={clsx(
          "size-3.5 transition-opacity",
          !dir && "opacity-0 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100 touch:opacity-100",
        )}
      />
    </button>
  );
}

export function Td({
  align = "left",
  className,
  ...props
}: Omit<ComponentProps<"td">, "align"> & { align?: Align }) {
  return (
    <td
      className={clsx(
        "h-12 border-b border-line px-3 align-middle first:pl-4 last:pr-4",
        ALIGN[align],
        className,
      )}
      {...props}
    />
  );
}
