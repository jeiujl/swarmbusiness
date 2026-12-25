import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Page, PageHeader, Pane } from "@/components/ui/pane";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <Page>
      <PageHeader title="Page not found" />
      <Pane>
        <EmptyState
          title="There is no page at this address"
          action={
            <ButtonLink href="/" variant="primary">
              Go to live requests
            </ButtonLink>
          }
        >
          The link may be old or mistyped. Every page is in the menu.
        </EmptyState>
      </Pane>
    </Page>
  );
}
