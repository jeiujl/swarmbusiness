"use client";

import { Info } from "lucide-react";
import { Button, Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui";
import { useVertical } from "@/lib/store";
import { resetEverything, resetIndustry } from "./reset";

export function SampleDataText() {
  return (
    <>
      Every name, number and message in here is made up, and no text or email is ever sent. What you
      change stays in this browser until you reset it.
    </>
  );
}

/** Says plainly that nothing in here is real, and puts it back the way it was. */
export function SampleDataNote() {
  const vertical = useVertical();
  return (
    <Popover>
      <PopoverTrigger className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left text-sm text-ink-3 hover:bg-hover hover:text-ink data-[state=open]:bg-selected data-[state=open]:text-ink pointer-coarse:h-10">
        <Info aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
        Sample data
      </PopoverTrigger>
      <PopoverContent side="top" aria-labelledby="sample-data-title">
        <h2 id="sample-data-title" className="text-sm font-semibold">
          This is sample data
        </h2>
        <p className="mt-1 text-sm text-pretty text-ink-2">
          <SampleDataText />
        </p>
        <div className="mt-3 flex flex-col gap-1.5">
          <PopoverClose asChild>
            <Button onClick={() => resetIndustry(vertical.id)}>Reset {vertical.label}</Button>
          </PopoverClose>
          <PopoverClose asChild>
            <Button variant="ghost" onClick={resetEverything}>
              Reset everything
            </Button>
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
}
