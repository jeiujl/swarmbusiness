import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Dispatch board" };

export default function BoardPage() {
  return (
    <PageHeader
      title="Dispatch board"
      description="Every job RingBack recovered, who has it and when."
    />
  );
}
