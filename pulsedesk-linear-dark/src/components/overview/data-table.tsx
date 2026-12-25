import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Headings and eight and a half rows: the half says there is more to scroll to. */
const HEIGHT = "max-h-[19.5rem]";

/** The numbers behind a chart. Scrolls inside itself, with its headings in view. */
export function DataTable({
  caption,
  head,
  children,
}: {
  caption: string;
  head: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn("overflow-y-auto overscroll-contain rounded-md border", HEIGHT)}>
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-raised text-xs text-ink-2">
          <tr>{head}</tr>
        </thead>
        <tbody className="divide-y">{children}</tbody>
      </table>
    </div>
  );
}

export function HeadCell({
  isNumber = false,
  children,
}: {
  isNumber?: boolean;
  children: ReactNode;
}) {
  return (
    <th scope="col" className={cn("h-8 px-3 font-medium", isNumber ? "text-right" : "text-left")}>
      {children}
    </th>
  );
}

export function Cell({
  isNumber = false,
  isQuiet = false,
  children,
}: {
  isNumber?: boolean;
  isQuiet?: boolean;
  children: ReactNode;
}) {
  return (
    <td
      className={cn(
        "h-8 px-3",
        isNumber && "text-right whitespace-nowrap",
        isQuiet && "whitespace-nowrap text-ink-3",
      )}
    >
      {children}
    </td>
  );
}
