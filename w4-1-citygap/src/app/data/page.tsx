import type { Metadata } from "next";
import { DataScreen } from "@/components/data/data-screen";

export const metadata: Metadata = {
  title: "Data",
  description: "See what the figures rest on, and load your own tables as CSV or JSON.",
};

export default function DataPage() {
  return <DataScreen />;
}
