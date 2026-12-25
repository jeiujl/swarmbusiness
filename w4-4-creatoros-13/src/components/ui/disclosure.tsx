import type { ReactNode } from "react";
import { Icon } from "./icons";

/** Extra detail behind one line. It is a native details element, so find-in-page opens it. */
export function Disclosure({
  label,
  children,
  open = false,
}: {
  /** What is inside, as a sentence or a name: "How this was measured". */
  label: ReactNode;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details open={open} className="group/more">
      <summary className="inline-flex min-h-9 items-center gap-1 rounded-md pr-2 text-sm font-medium text-ink pointer-coarse:min-h-11">
        <Icon name="chevron" className="-ml-1.5 size-4.5 -rotate-90 transition-transform group-open/more:rotate-0" />
        {label}
      </summary>
      <div className="pt-2 pb-1">{children}</div>
    </details>
  );
}
