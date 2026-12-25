import clsx from "clsx";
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

export function Th({
  align = "left",
  className,
  ...props
}: Omit<ComponentProps<"th">, "align"> & { align?: Align }) {
  return (
    <th
      scope="col"
      className={clsx(
        "h-9 border-b border-line px-3 text-micro font-medium whitespace-nowrap text-ink-3 first:pl-4 last:pr-4",
        ALIGN[align],
        className,
      )}
      {...props}
    />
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
