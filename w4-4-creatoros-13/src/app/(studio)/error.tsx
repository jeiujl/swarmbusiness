"use client";

import { Button, LinkButton } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { PageHeader } from "@/components/ui/page";

/** Takes the place of a page that broke. The nav, the creator menu and the badge around it keep working. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <PageHeader
        title="This page stopped working"
        summary="Everything you typed is still saved in this browser. The other pages should be fine."
      />
      <div className="mt-9 max-w-[42rem] space-y-6">
        <div className="flex flex-wrap gap-2">
          <Button look="primary" onClick={() => retry()}>
            Try again
          </Button>
          <LinkButton href="/">Start at Voice Lock</LinkButton>
        </div>
        <p>
          If it happens again, something you pasted may have set it off. Take out the last thing you added, or choose
          Start over in the creator menu. You can undo it.
        </p>
        <Disclosure label="Details for whoever fixes it">
          <pre className="rounded-sm bg-well p-4 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
            {error instanceof Error ? (error.stack ?? error.message) : String(error)}
          </pre>
        </Disclosure>
      </div>
    </>
  );
}
