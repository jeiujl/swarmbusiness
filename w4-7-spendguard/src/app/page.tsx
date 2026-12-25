import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane, PaneGrid, PaneHeader } from "@/components/ui/pane";

// The title template in layout.tsx does not reach a page in the same folder, so this one is written out in full.
export const metadata: Metadata = { title: "Live | SpendGuard" };

export default function LivePage() {
  return (
    <Page fill>
      <PageHeader title="Live" description="Every purchase your agents propose, checked before any money moves." />
      <PaneGrid columns="minmax(0, 1fr) 340px">
        <Pane>
          <PaneHeader title="Requests" />
          <EmptyState title="This list is not built yet">
            Purchases will appear here as agents propose them, newest first, each with its twelve checks and the decision.
          </EmptyState>
        </Pane>
        <Pane>
          <PaneHeader title="December so far" />
          <EmptyState title="This statement is not built yet">
            It will add up what was approved, what is waiting and what was denied this month.
          </EmptyState>
        </Pane>
      </PaneGrid>
    </Page>
  );
}
