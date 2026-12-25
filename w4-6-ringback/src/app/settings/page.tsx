import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <PageHeader
      title="Settings"
      description="Hours, texts, intake questions, emergency words and job values."
    />
  );
}
