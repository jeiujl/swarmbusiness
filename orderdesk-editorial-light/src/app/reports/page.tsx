import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportsLoading } from "@/components/reports/reports-frame";
import { ReportsView } from "@/components/reports/reports-view";

export const metadata: Metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <Suspense fallback={<ReportsLoading />}>
      <ReportsView />
    </Suspense>
  );
}
