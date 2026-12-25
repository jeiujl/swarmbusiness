import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Recovered revenue" };

export default function RevenuePage() {
  return (
    <PageHeader
      title="Recovered revenue"
      description="What missed calls brought back in the last 30 days."
    />
  );
}
