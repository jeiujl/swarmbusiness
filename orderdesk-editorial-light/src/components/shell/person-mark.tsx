import clsx from "clsx";

/** Initials in a circle. Decorative: put the name beside it, or in a label around it. */
export function PersonMark({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2);
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-line-2 bg-paper text-micro font-medium text-ink-2",
        className,
      )}
    >
      {initials}
    </span>
  );
}
