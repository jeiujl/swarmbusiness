import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane, PaneGrid, PaneHeader } from "@/components/ui/pane";

export const metadata: Metadata = { title: "Policies" };

export default function PoliciesPage() {
  return (
    <Page fill>
      <PageHeader title="Policies" description="The twelve checks every purchase goes through, and the limits they use." />
      <PaneGrid columns="minmax(0, 1fr) 440px">
        <Pane>
          <PaneHeader title="Rules" />
          <EmptyState title="The rule builder is not built yet">
            Each rule will read as a sentence here, with its limits editable in place.
          </EmptyState>
        </Pane>
        <Pane>
          <PaneHeader title="What would change" />
          <EmptyState title="The simulator is not built yet">
            Before you publish a change, this pane will show which past purchases it would have decided differently.
          </EmptyState>
        </Pane>
      </PaneGrid>
    </Page>
  );
}
