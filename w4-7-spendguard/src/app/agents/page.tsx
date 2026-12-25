import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane, PaneGrid, PaneHeader } from "@/components/ui/pane";

export const metadata: Metadata = { title: "Agents" };

export default function AgentsPage() {
  return (
    <Page fill>
      <PageHeader title="Agents" description="Who can buy, what each may buy, and how much of its budget is left." />
      <PaneGrid columns="minmax(0, 1fr) 440px">
        <Pane>
          <PaneHeader title="Budgets this month" />
          <EmptyState title="This list is not built yet">
            Each agent will appear here with its budget, what it has committed and what is waiting for review.
          </EmptyState>
        </Pane>
        <Pane>
          <PaneHeader title="Selected agent" />
          <EmptyState title="This view is not built yet">
            Pick an agent to see its spending by day and its recent requests, or to freeze it.
          </EmptyState>
        </Pane>
      </PaneGrid>
    </Page>
  );
}
