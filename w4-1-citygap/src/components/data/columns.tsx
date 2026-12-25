import type { ReactNode } from "react";

/** Three things side by side that a person compares. Their headings and first rules line up. */
export function Columns({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-8 md:grid-cols-3 md:grid-rows-[auto_auto] md:gap-y-0">
      {children}
    </div>
  );
}

export function Column({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <div className="md:row-span-2 md:grid md:grid-rows-subgrid">
      <div className="pb-3">
        <h3 className="text-title">{title}</h3>
        <p className="mt-0.5 text-ink-2">{note}</p>
      </div>
      <dl className="border-t border-ink">{children}</dl>
    </div>
  );
}

export function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="border-b py-2.5">
      <dt className="font-medium text-pretty">{term}</dt>
      <dd className="mt-0.5 text-pretty text-ink-2">{children}</dd>
    </div>
  );
}
