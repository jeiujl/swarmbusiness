import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane, PaneGrid, PaneHeader } from "@/components/ui/pane";

export const metadata: Metadata = { title: "Vendors" };

export default function VendorsPage() {
  return (
    <Page fill>
      <PageHeader
        title="Vendors"
        description="The vendors your agents may use, the ones you block, and the ones nobody has decided on."
      />
      <PaneGrid columns="minmax(0, 1fr) 440px">
        <Pane>
          <PaneHeader title="All vendors" />
          <EmptyState title="This table is not built yet">
            Every vendor your agents have proposed will appear here with its status and what you have spent there.
          </EmptyState>
        </Pane>
        <Pane>
          <PaneHeader title="Selected vendor" />
          <EmptyState title="This view is not built yet">
            Pick a vendor to approve or block it and to see its history.
          </EmptyState>
        </Pane>
      </PaneGrid>
    </Page>
  );
}
