import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane, PaneGrid, PaneHeader } from "@/components/ui/pane";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <Page fill>
      <PageHeader title="Reports" description="The month's spend controls on paper, for finance, auditors and the board." />
      <PaneGrid columns="340px minmax(0, 1fr)">
        <Pane>
          <PaneHeader title="Options" />
          <EmptyState title="Exports are not built yet">
            Choose a month here, then download the report or its figures.
          </EmptyState>
        </Pane>
        <Pane>
          <PaneHeader title="Preview" />
          <EmptyState title="The preview is not built yet">
            The report will appear here exactly as it will download.
          </EmptyState>
        </Pane>
      </PaneGrid>
    </Page>
  );
}
