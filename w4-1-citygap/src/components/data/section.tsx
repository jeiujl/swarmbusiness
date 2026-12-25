import { useId, type ReactNode } from "react";

/** One part of the page. Its heading and a word of help stand in the margin and stay in view. */
export function DataSection({
  title,
  note,
  children,
}: {
  title: string;
  note: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="grid gap-x-14 gap-y-4 border-t border-rule-strong px-4 pt-6 pb-9 lg:grid-cols-[15rem_minmax(0,1fr)] xl:px-6 xl:pt-7 xl:pb-12"
    >
      <div className="lg:sticky lg:top-6 lg:self-start">
        <h2 id={id} tabIndex={-1} className="scroll-mt-6 text-heading outline-none">
          {title}
        </h2>
        <p className="mt-1.5 max-w-120 text-body text-ink-2">{note}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
