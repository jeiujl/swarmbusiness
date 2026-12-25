import { X } from "lucide-react";
import { useId, type ReactNode } from "react";
import { IconButton } from "./button";
import { cn } from "./cn";

/** The top of a side panel. It names what is selected and stays in view while the rest scrolls. */
export function PanelHeader({
  title,
  actions,
  closeLabel,
  onClose,
}: {
  title: ReactNode;
  /** Icon buttons to the left of the close button. */
  actions?: ReactNode;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <header className="sticky top-0 z-10 flex items-start gap-0.5 bg-paper pt-3 pr-2.5 pb-1.5 pl-4 @lg:pl-5">
      <h2 className="mr-auto pt-1 text-heading">{title}</h2>
      {actions}
      <IconButton label={closeLabel} onClick={onClose}>
        <X size={18} aria-hidden="true" />
      </IconButton>
    </header>
  );
}

/** One topic in a side panel, set off by a hairline. The panel itself must be a `@container`. */
export function PanelSection({
  title,
  aside,
  children,
  className,
}: {
  title: ReactNode;
  /** Sits on the title's baseline, at the right, or below it where there is no room. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("border-t px-4 pt-5 pb-6 @lg:px-5", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 id={id} className="text-title">
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
