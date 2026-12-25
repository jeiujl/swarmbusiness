import type { Metadata } from "next";
import { Suspense } from "react";
import { InboxLoading, InboxView } from "@/components/inbox/inbox-view";

export const metadata: Metadata = { title: "Inbox" };

export default function InboxPage() {
  return (
    <Suspense fallback={<InboxLoading />}>
      <InboxView />
    </Suspense>
  );
}
