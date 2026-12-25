import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane, PaneHeader } from "@/components/ui/pane";

export const metadata: Metadata = { title: "Audit log" };

export default function AuditPage() {
  return (
    <Page fill>
      <PageHeader title="Audit log" description="Every decision and every change, in order, sealed so that edits show." />
      <Pane>
        <PaneHeader title="Events" />
        <EmptyState title="This timeline is not built yet">
          Decisions, policy changes, vendor changes and exports will appear here by day, with who made them and when.
        </EmptyState>
      </Pane>
    </Page>
  );
}
