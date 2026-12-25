import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { LampTone } from "@/lib/labels";
import { count as formatCount } from "@/lib/format";
import { Lamp } from "./lamp";
import { PanelCount, PanelHeader } from "./panel";

export interface LaneProps extends Omit<ComponentProps<"section">, "title"> {
  title: string;
  lamp: LampTone;
  count: number;
  /** One line under the title, such as what the lane is worth. */
  detail?: ReactNode;
  /** A ticket is being held over this lane. */
  receiving?: boolean;
}

/** One column of the dispatch board: a paper header over a grey tray of JobTickets. */
export function Lane({
  title,
  lamp,
  count,
  detail,
  receiving = false,
  className,
  children,
  ...rest
}: LaneProps) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "surface-paper flex min-w-0 flex-col rounded-md",
        receiving && "outline-3 outline-hivis outline-dashed",
        className,
      )}
      {...rest}
    >
      <PanelHeader id={headingId} title={title} lead={<Lamp tone={lamp} />} description={detail}>
        <PanelCount>{formatCount(count)}</PanelCount>
      </PanelHeader>
      <div className="flex min-h-24 flex-1 flex-col gap-2.5 rounded-b-md bg-steel-100 p-2.5">
        {children}
      </div>
    </section>
  );
}
