import type { Metadata } from "next";
import { Suspense } from "react";
import { ApprovalsLoading, ApprovalsView } from "@/components/approvals/approvals-view";

export const metadata: Metadata = { title: "Approvals" };

export default function ApprovalsPage() {
  return (
    <Suspense fallback={<ApprovalsLoading />}>
      <ApprovalsView />
    </Suspense>
  );
}
