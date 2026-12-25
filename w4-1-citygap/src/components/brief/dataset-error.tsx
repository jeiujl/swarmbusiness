"use client";

import { SheetMessage } from "@/components/shell/blank-sheet";
import { Button } from "@/components/ui";
import { useDataStore } from "@/lib/state";
import { DemoDataButton } from "./demo-data-button";

/** An import that cannot be modeled fails again on every visit, so there is a way back to the demo. */
export function DatasetError({ title, message }: { title: string; message: string }) {
  const init = useDataStore((state) => state.init);
  return (
    <SheetMessage
      title={title}
      actions={
        <>
          <Button variant="primary" onClick={() => void init()}>
            Try again
          </Button>
          <DemoDataButton />
        </>
      }
    >
      {message}
    </SheetMessage>
  );
}
