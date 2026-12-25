"use client";

import { History, RotateCw } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { ResetDemoDialog } from "@/components/shell/reset-demo";
import { Button, ButtonLink } from "@/components/ui/button";

/**
 * A full page load, not the framework's own retry. That one only renders again, and a script that
 * failed to load on a bad connection stays failed until the page is loaded afresh. Saved work survives.
 */
const loadAgain = () => window.location.reload();

export default function PageError({ error }: { error: unknown }) {
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="max-w-2xl md:py-8">
      <PageHeader
        title="This page dropped the call."
        description="Something went wrong while it was loading. The rest of the demo still works, and nothing you did was lost. If it happens again, reset the demo."
      />
      <div className="flex flex-wrap gap-2.5">
        <Button variant="primary" icon={RotateCw} onClick={loadAgain}>
          Try again
        </Button>
        <ButtonLink href="/" icon={History}>
          Open the simulator
        </ButtonLink>
        <Button variant="quiet" onClick={() => setAsking(true)}>
          Reset demo
        </Button>
      </div>
      <ResetDemoDialog open={asking} onClose={() => setAsking(false)} onReset={loadAgain} />
    </div>
  );
}
