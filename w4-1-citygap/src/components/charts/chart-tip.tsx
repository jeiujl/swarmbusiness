/**
 * Detail that appears while the pointer or the keyboard is on a mark. The parent needs the classes
 * `group/tip relative`. Screen readers skip it, so it may only repeat figures found elsewhere.
 */
export function ChartTip({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none invisible absolute bottom-full left-0 z-20 mb-1 grid grid-cols-[auto_auto] gap-x-4 rounded-md border border-rule-strong bg-raised px-3 py-2 text-left text-caption opacity-0 shadow-lift transition-opacity duration-100 group-hover/tip:visible group-hover/tip:opacity-100 group-has-focus-visible/tip:visible group-has-focus-visible/tip:opacity-100"
    >
      {rows.map(({ label, value }) => (
        <span key={label} className="col-span-2 grid grid-cols-subgrid items-baseline">
          <span className="text-ink-2">{label}</span>
          <span className="figure text-right text-ink">{value}</span>
        </span>
      ))}
    </span>
  );
}
