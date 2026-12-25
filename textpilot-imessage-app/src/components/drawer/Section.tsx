import { useId, type ReactNode } from "react";
import { Count } from "./Count";

export function Section({ name, title, count, children }: { name: string; title: string; count?: number; children: ReactNode }) {
  const id = useId();
  return (
    <section className="drawer-section" data-section={name} aria-labelledby={id}>
      <h3 id={id} className="drawer-head" data-flow="head">
        {title}
        {count !== undefined && <Count n={count} of={name} />}
      </h3>
      {children}
    </section>
  );
}
