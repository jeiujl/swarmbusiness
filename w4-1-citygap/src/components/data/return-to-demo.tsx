"use client";

import { useState } from "react";
import { Button, Dialog, toast } from "@/components/ui";
import * as format from "@/lib/format";
import { useDataStore } from "@/lib/state";
import type { Dataset } from "@/lib/types";
import { downloadDataset } from "./downloads";

/** The way back from an import. It asks first, because the import is then gone from this browser. */
export function ReturnToDemo({ dataset }: { dataset: Dataset }) {
  const resetToDemo = useDataStore((state) => state.resetToDemo);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    await resetToDemo();
    if (useDataStore.getState().status === "ready") toast("Returned to demo data");
  }

  return (
    <>
      <Button onClick={() => setAsking(true)}>Return to demo data</Button>
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Return to the demo data?"
        className="w-[min(92vw,28rem)]"
        footer={
          <>
            <Button variant="quiet" onClick={() => setAsking(false)}>
              Keep my import
            </Button>
            <Button variant="primary" disabled={busy} onClick={() => void confirm()}>
              Return to demo data
            </Button>
          </>
        }
      >
        <div className="px-5 py-4">
          <p>
            This removes {dataset.source.filename} from this browser, with its{" "}
            {format.plural(dataset.vacancies.length, "vacant storefront")} and{" "}
            {format.plural(dataset.businesses.length, "business", "businesses")}. The file on your
            computer stays as it is.
          </p>
          <Button size="sm" className="mt-3" onClick={() => downloadDataset(dataset)}>
            Download a copy first
          </Button>
        </div>
      </Dialog>
    </>
  );
}
