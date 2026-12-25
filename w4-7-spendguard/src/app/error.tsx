"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane } from "@/components/ui/pane";

/** Takes the place of a page that failed. The shell around it keeps working, so the menu and Reset demo are at hand. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Page>
      <PageHeader title="This page stopped working" />
      <Pane>
        <EmptyState
          title="Part of this page could not be shown"
          action={
            <Button variant="primary" onClick={() => retry()}>
              Try again
            </Button>
          }
        >
          Your decisions and changes are safe. If trying again does not help, use Reset demo to go back to the opening data.
        </EmptyState>
      </Pane>
    </Page>
  );
}
