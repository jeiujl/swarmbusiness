"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Page } from "@/components/ui/page";
import { forgetEverything } from "@/lib/forget";
import { useSettling } from "@/lib/settling";

function Reset({ onKeep }: { onKeep: () => void }) {
  const settling = useSettling();
  return (
    <div role="group" aria-label="Reset the demo?" {...settling}>
      <p className="max-w-[60ch] text-pretty">
        Everything done in this browser is lost for good: approved quotes, decisions on orders, pasted requests and
        settings.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button autoFocus onClick={onKeep}>
          Keep everything
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            forgetEverything();
            // The page is loaded anew, because whatever broke may still be in memory.
            window.location.assign(window.location.origin);
          }}
        >
          Reset the demo
        </Button>
      </div>
    </div>
  );
}

/** What stands in for a page that could not be shown. */
export function Broken({ onRetry }: { onRetry: () => void }) {
  const [asked, setAsked] = useState(false);
  return (
    <Page
      title="This page could not be shown"
      description="What you did before is still saved in this browser. If trying again does not help, resetting the demo does."
    >
      {asked ? (
        <Reset onKeep={() => setAsked(false)} />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={onRetry}>
            Try again
          </Button>
          <Button onClick={() => setAsked(true)}>Reset the demo</Button>
        </div>
      )}
    </Page>
  );
}
