import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Align = "left" | "right";

export interface TableProps extends ComponentProps<"table"> {
  /** What the table lists. Screen readers announce it; nobody else sees it. */
  caption: string;
}

/**
 * Rows of work on a white panel. The header sticks under the console, or to the top of a drawer.
 * Put numbers in cells with `align="right"`.
 */
export function Table({ caption, className, children, ...rest }: TableProps) {
  return (
    <table className={cn("w-full border-separate border-spacing-0 text-left", className)} {...rest}>
      <caption className="sr-only">{caption}</caption>
      {children}
    </table>
  );
}

/** Holds one row of Th and SortHeader. */
export function TableHead({ children }: { children: ReactNode }) {
  return (
    <thead>
      <tr>{children}</tr>
    </thead>
  );
}

/** What a press on a row must leave alone: controls, and any menu or window opened from inside it. */
const OWN_BUSINESS = "a, button, input, select, textarea, label, dialog, [popover]";

const HEAD =
  "sticky top-(--table-top) z-10 h-10 border-b border-edge pointer-coarse:h-11 bg-white px-3 text-sm font-medium text-muted first:rounded-tl-md first:pl-4 last:rounded-tr-md last:pr-4";

export interface ThProps extends ComponentProps<"th"> {
  align?: Align;
}

export function Th({ align = "left", className, ...rest }: ThProps) {
  return (
    <th scope="col" className={cn(HEAD, align === "right" && "text-right", className)} {...rest} />
  );
}

export type SortDirection = "asc" | "desc";

export interface SortState<Column extends string> {
  column: Column;
  direction: SortDirection;
}

/** Pressing the sorted column turns it around. Pressing another starts it in its natural direction. */
export function nextSort<Column extends string>(
  current: SortState<Column> | null,
  column: Column,
  first: SortDirection,
): SortState<Column> {
  if (current?.column !== column) return { column, direction: first };
  return { column, direction: current.direction === "asc" ? "desc" : "asc" };
}

export interface SortHeaderProps<Column extends string> extends Omit<ThProps, "children"> {
  column: Column;
  sort: SortState<Column> | null;
  onSort: (next: SortState<Column>) => void;
  /** Direction on the first press. Names read best A to Z; dates and money read best largest first. */
  first?: SortDirection;
  children: ReactNode;
}

/** A column heading that sorts the table. The heading reports the direction; the button changes it. */
export function SortHeader<Column extends string>({
  column,
  sort,
  onSort,
  first = "asc",
  align = "left",
  className,
  children,
  ...rest
}: SortHeaderProps<Column>) {
  const direction = sort?.column === column ? sort.direction : null;
  const Arrow = direction === null ? ChevronsUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={direction === null ? "none" : direction === "asc" ? "ascending" : "descending"}
      className={cn(HEAD, align === "right" && "text-right", className)}
      {...rest}
    >
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, column, first))}
        className={cn(
          "-mx-1.5 inline-flex h-7 items-center gap-1 rounded-xs px-1.5 hover:bg-steel-100 hover:text-ink pointer-coarse:h-11",
          align === "right" && "flex-row-reverse",
          direction !== null && "font-semibold text-ink",
        )}
      >
        {children}
        <Arrow
          aria-hidden="true"
          strokeWidth={direction === null ? 2 : 2.6}
          className="size-3.5 shrink-0"
        />
      </button>
    </th>
  );
}

export function TableBody(props: ComponentProps<"tbody">) {
  return <tbody {...props} />;
}

export interface TrProps extends ComponentProps<"tr"> {
  /** Its details are open. */
  selected?: boolean;
  /**
   * Opens the row's details from a press anywhere on it. This is a shortcut for mice and thumbs: the
   * first cell still needs a button that does the same, for the keyboard and screen readers.
   */
  onOpen?: () => void;
}

export function Tr({ selected = false, onOpen, onClick, className, ...rest }: TrProps) {
  return (
    <tr
      aria-current={selected || undefined}
      onClick={(event) => {
        onClick?.(event);
        if (!onOpen || event.defaultPrevented) return;
        if ((event.target as Element).closest(OWN_BUSINESS)) return;
        // Somebody dragging over a phone number wants to copy it.
        if (window.getSelection()?.isCollapsed === false) return;
        // Focus has to be somewhere for a drawer to hand it back to.
        event.currentTarget.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
        onOpen();
      }}
      className={cn(
        "group/row",
        selected ? "bg-hivis-100" : "hover:bg-hover",
        onOpen && "cursor-pointer",
        className,
      )}
      {...rest}
    />
  );
}

export interface TdProps extends ComponentProps<"td"> {
  align?: Align;
}

export function Td({ align = "left", className, ...rest }: TdProps) {
  return (
    <td
      className={cn(
        // Positioned so that a stretched target inside a cell cannot spread over the page.
        "relative border-b border-steel-100 px-3 py-2.5 align-middle pointer-coarse:py-3 group-last/row:border-b-0 first:pl-4 last:pr-4",
        align === "right" && "text-right tabular-nums",
        className,
      )}
      {...rest}
    />
  );
}
