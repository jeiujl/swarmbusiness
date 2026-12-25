"use client";

import { ChartNoAxesColumn, Table2 } from "lucide-react";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { Button, Card, CardHeader } from "@/components/ui";
import { usePaletteCommands } from "@/lib/palette";
import { cn } from "@/lib/utils";

/** A chart, and the same numbers as a table one click away. */
export function ChartCard({
  id,
  title,
  description,
  subject,
  isBareOnPhone = false,
  chart,
  table,
}: {
  id: string;
  title: string;
  description?: string;
  /** Names the chart in Cmd+K: "first response". */
  subject: string;
  /** There the title is read out and not shown, to leave the height to the chart. */
  isBareOnPhone?: boolean;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [isTable, setIsTable] = useState(false);
  const card = useRef<HTMLElement>(null);
  const Icon = isTable ? ChartNoAxesColumn : Table2;

  usePaletteCommands(
    useMemo(
      () => [
        {
          id: `${id} view`,
          title: `View ${subject} as a ${isTable ? "chart" : "table"}`,
          icon: isTable ? ChartNoAxesColumn : Table2,
          run: () => {
            setIsTable(!isTable);
            /* From Cmd+K the card may be off screen, and a change nobody sees looks like none. */
            requestAnimationFrame(() => card.current?.scrollIntoView({ block: "nearest" }));
          },
        },
      ],
      [id, subject, isTable],
    ),
  );

  return (
    <Card asChild>
      <section ref={card} aria-labelledby={`${id}-title`} data-testid={id}>
        <CardHeader
          title={<span id={`${id}-title`}>{title}</span>}
          description={description}
          className={cn("items-start pt-3", isBareOnPhone && "max-md:sr-only")}
          actions={
            <Button
              variant="ghost"
              size="sm"
              icon={Icon}
              data-present="hide"
              className="-mr-2"
              onClick={() => setIsTable(!isTable)}
            >
              <span className="max-sm:sr-only">View as {isTable ? "chart" : "table"}</span>
            </Button>
          }
        />
        <div className={cn("px-4 pb-4", isBareOnPhone && "max-md:pt-3")}>
          {isTable ? table : chart}
        </div>
      </section>
    </Card>
  );
}
