"use client";

import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import {
  type ComponentProps, createContext, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject, useContext,
  useLayoutEffect, useRef,
} from "react";
import { cn } from "@/lib/cn";
import { isPlainClick } from "./plain-click";

export interface TableProps extends ComponentProps<"table"> {
  /** What the rows are, for screen readers: "Purchase requests, newest first". */
  label: string;
}

/**
 * A real table that runs to the edges of its pane: the first and last cells sit on the page gutter. Put it in a
 * PaneBody with `padded={false}`, and give it one TableHead and one TableBody.
 */
export function Table({ label, className, children, ...rest }: TableProps) {
  return (
    <table className={cn("edge-table w-full border-separate border-spacing-0 text-sm", className)} {...rest}>
      <caption className="sr-only">{label}</caption>
      {children}
    </table>
  );
}

type CellAlign = "start" | "end";

/** How wide the pane is, not the window: `medium` is 560px and up, `wide` is 760px and up. */
export type PaneWidth = "medium" | "wide";

/** The row of headings: put Th and SortTh straight inside. It sticks to the top of whatever scrolls, as one piece. */
export function TableHead({ className, children, ...rest }: ComponentProps<"thead">) {
  return (
    <thead className={cn("sticky top-(--sticky-top) z-10", className)} {...rest}>
      <tr className="row-ground [--row-ground:var(--sheet)]">{children}</tr>
    </thead>
  );
}

/** The cells at the two edges get the page gutter from the stylesheet, which knows when a column is dropped. */
const CELL = "px-2.5";
const HEAD_CELL = "head-rule h-9 text-left text-xs font-medium whitespace-nowrap text-ink-2";

export interface ThProps extends Omit<ComponentProps<"th">, "align"> {
  /** `end` for a column of figures. */
  align?: CellAlign;
  /** Drops the column when its pane is narrower than this. Set the same on its cells, and say it in a Fold instead. */
  hideBelow?: PaneWidth;
}

export function Th({ align = "start", hideBelow, className, ...rest }: ThProps) {
  return (
    <th
      scope="col"
      data-hide-below={hideBelow}
      className={cn(CELL, HEAD_CELL, align === "end" && "text-right", className)}
      {...rest}
    />
  );
}

export interface Sort<K extends string> {
  key: K;
  direction: "asc" | "desc";
}

export interface SortThProps<K extends string> extends Omit<ThProps, "onClick"> {
  sortKey: K;
  sort: Sort<K>;
  onSort: (sort: Sort<K>) => void;
  /** The direction of the first click. Figures usually start with the largest. */
  firstDirection?: Sort<K>["direction"];
  children: ReactNode;
}

/** A column heading that sorts. A second click turns the order around. */
export function SortTh<K extends string>({
  sortKey,
  sort,
  onSort,
  firstDirection = "asc",
  align = "start",
  hideBelow,
  className,
  children,
  ...rest
}: SortThProps<K>) {
  const active = sort.key === sortKey;
  const flipped = sort.direction === "asc" ? "desc" : "asc";
  const Icon = !active ? ChevronsUpDown : sort.direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}
      data-hide-below={hideBelow}
      className={cn(CELL, HEAD_CELL, align === "end" && "text-right", className)}
      {...rest}
    >
      <button
        type="button"
        onClick={() => onSort({ key: sortKey, direction: active ? flipped : firstDirection })}
        className={cn(
          "relative inline-flex h-7 items-center gap-1 rounded-md font-medium transition-colors duration-150 hover:text-ink",
          // On a phone the touch area reaches past the row of headings.
          "max-lg:before:absolute max-lg:before:inset-x-0 max-lg:before:-inset-y-2",
          align === "end" && "flex-row-reverse",
          active && "text-ink",
        )}
      >
        {children}
        <Icon size={12} strokeWidth={2.25} aria-hidden className={active ? undefined : "text-ink-3"} />
      </button>
    </th>
  );
}

/** Up, Down, Home and End move between the rows' buttons, so a long list does not take a Tab per row. */
export function TableBody({ onKeyDown, ...rest }: ComponentProps<"tbody">) {
  function move(event: KeyboardEvent<HTMLTableSectionElement>) {
    onKeyDown?.(event);
    if (!(event.target as HTMLElement).matches("[data-row-target]")) return;
    const targets = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-row-target]")];
    const at = targets.indexOf(event.target as HTMLElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: targets.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    targets[next]?.focus();
  }
  return <tbody onKeyDown={move} {...rest} />;
}

interface RowState {
  selected: boolean;
  onActivate?: () => void;
}

const RowContext = createContext<RowState>({ selected: false });

export interface TrProps extends ComponentProps<"tr"> {
  selected?: boolean;
  /**
   * Opens what the row is about. A click anywhere on the row calls it, and so does the row's RowTarget, which is how
   * the keyboard gets there. Always put one RowTarget in the row when you set this.
   */
  onActivate?: () => void;
  /** Opens the row by pushing the rows below it down. The first part of a request's arrival. */
  arriving?: boolean;
}

export function Tr({ selected = false, onActivate, arriving = false, onClick, className, children, ...rest }: TrProps) {
  const row = useRef<HTMLTableRowElement>(null);
  useRowOpening(row, arriving);

  function activate(event: MouseEvent<HTMLTableRowElement>) {
    onClick?.(event);
    if (!onActivate || event.defaultPrevented) return;
    if ((event.target as HTMLElement).closest("a, button, input, select, textarea, label")) return;
    // Selecting text in a row, to copy a vendor's name, is not a click on it.
    if (window.getSelection()?.toString()) return;
    onActivate();
  }

  return (
    <RowContext value={{ selected, onActivate }}>
      <tr
        ref={row}
        data-selected={selected || undefined}
        onClick={activate}
        className={cn(
          "row-ground group/row transition-[background-color,box-shadow] duration-150 [&:last-child>*]:border-b-0",
          selected ? "[--row-ground:var(--sheet-3)]" : onActivate && "hover:[--row-ground:var(--sheet-2)]",
          onActivate && "cursor-pointer",
          className,
        )}
        {...rest}
      >
        {children}
      </tr>
    </RowContext>
  );
}

export interface TdProps extends Omit<ComponentProps<"td">, "align"> {
  align?: CellAlign;
  /** For amounts, percentages, times, ids and hashes. */
  figure?: boolean;
  /** The same as on the column's heading. */
  hideBelow?: PaneWidth;
}

export function Td({ align = "start", figure = false, hideBelow, className, ...rest }: TdProps) {
  return (
    <td
      data-hide-below={hideBelow}
      className={cn(
        CELL,
        // Baseline, so amounts, ticks and stamps stand on the first line of a row whose other cells run to two.
        "border-b border-line py-2 align-baseline",
        align === "end" && "text-right",
        figure && "figure whitespace-nowrap",
        className,
      )}
      {...rest}
    />
  );
}

/** The quieter second line of a cell: the agent under an item, the status under a vendor. */
export function CellNote({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cn("text-xs text-ink-2", className)} {...rest} />;
}

/**
 * Says inside another cell what a dropped column would have said. It shows exactly when columns with the same
 * `hideBelow` are gone, so nothing is lost on a phone: the vendor moves under the item, the stamp under that.
 */
export function Fold({ below, className, ...rest }: ComponentProps<"div"> & { below: PaneWidth }) {
  return <div data-below={below} className={cn("fold", className)} {...rest} />;
}

export interface RowTargetProps {
  /**
   * Makes it a link, which can be opened in a new tab. When the row also has an `onActivate`, a plain click calls that
   * instead of following the link. Without an `href` it is a button that calls the row's `onActivate`.
   */
  href?: string;
  children: ReactNode;
  className?: string;
}

/** The part of a clickable row that takes the focus. Wrap the row's main words in it. The whole row shows the ring. */
export function RowTarget({ href, children, className }: RowTargetProps) {
  const { selected, onActivate } = useContext(RowContext);
  const shared = {
    "data-row-target": "",
    "aria-current": selected || undefined,
    // As an inline flex box its baseline is its first line. A plain button's is its last, which would pull the row's
    // other cells down to the second line of a long name.
    className: cn("inline-flex text-left font-medium text-ink", className),
  };
  if (href && onActivate) {
    return (
      <a
        href={href}
        onClick={(event) => {
          if (!isPlainClick(event)) return;
          event.preventDefault();
          onActivate();
        }}
        {...shared}
      >
        <span>{children}</span>
      </a>
    );
  }
  if (href) {
    return (
      <Link href={href} {...shared}>
        <span>{children}</span>
      </Link>
    );
  }
  return (
    <button type="button" onClick={onActivate} {...shared}>
      <span>{children}</span>
    </button>
  );
}

const OPENING: KeyframeAnimationOptions = { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };

/** Slides the rows below down from where they were and uncovers the new one, without animating any layout. */
function useRowOpening(row: RefObject<HTMLTableRowElement | null>, arriving: boolean) {
  useLayoutEffect(() => {
    const element = row.current;
    if (!arriving || !element?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const height = element.offsetHeight;
    element.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0)" }], OPENING);
    for (let below = element.nextElementSibling; below; below = below.nextElementSibling) {
      below.animate([{ transform: `translateY(-${height}px)` }, { transform: "none" }], OPENING);
    }
  }, [row, arriving]);
}
