import type { Metadata } from "next";
import { LinkButton, Page } from "@/components/ui";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <Page
      title="There is nothing at this address"
      description="The link may be old, or the request or quote may belong to another browser."
    >
      <div className="flex flex-wrap gap-2">
        <LinkButton href="/" variant="primary">
          Open the workbench
        </LinkButton>
        <LinkButton href="/inbox">Open the inbox</LinkButton>
      </div>
    </Page>
  );
}
