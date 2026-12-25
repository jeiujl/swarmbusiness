import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane, PaneGrid, PaneHeader } from "@/components/ui/pane";

export const metadata: Metadata = { title: "Review" };

export default function ReviewPage() {
  return (
    <Page fill>
      <PageHeader title="Review" description="Purchases the rules could not settle, with the most money at risk first." />
      <PaneGrid columns="420px minmax(0, 1fr)">
        <Pane>
          <PaneHeader title="Waiting" />
          <EmptyState title="This list is not built yet">Every purchase that needs a person will appear here.</EmptyState>
        </Pane>
        <Pane>
          <PaneHeader title="Selected purchase" />
          <EmptyState title="This view is not built yet">
            Pick a purchase to see why it was stopped, then approve or deny it here.
          </EmptyState>
        </Pane>
      </PaneGrid>
    </Page>
  );
}
