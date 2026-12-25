import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Monthly report" };

export default function ReportPage() {
  return (
    <PageHeader
      title="Monthly recovered revenue report"
      description="The month on one page, ready to print for the owner."
    />
  );
}
