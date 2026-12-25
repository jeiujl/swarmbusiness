import clsx from "clsx";

/** How far along something is. Leave value out when nobody can know. */
export function Progress({
  label,
  value,
  max = 1,
  className,
}: {
  label: string;
  value?: number;
  max?: number;
  className?: string;
}) {
  const known = value !== undefined;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={clsx("h-1 overflow-hidden rounded-full bg-line", className)}
    >
      <div
        className={clsx(
          "h-full rounded-full bg-ink",
          known ? "transition-[width] duration-200 ease-settle" : "w-1/3 animate-travel",
        )}
        style={known ? { width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%` } : undefined}
      />
    </div>
  );
}

/** Holds the place of something that is still being worked out, at the size it will have. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={clsx("block rounded-tag bg-line/80", className)} />;
}
