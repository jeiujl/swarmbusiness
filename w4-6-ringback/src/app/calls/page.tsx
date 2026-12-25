import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Call log" };

export default function CallsPage() {
  return (
    <PageHeader
      title="Call log"
      description="Each call, the texts that followed and how it ended."
    />
  );
}
