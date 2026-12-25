import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Prospecting" };

export default function ProspectingPage() {
  return (
    <PageHeader
      title="Prospecting"
      description="Shops that did not pick up after hours, with what each missed call was worth."
    />
  );
}
