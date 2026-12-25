import type { Metadata } from "next";
import { ReportScreen } from "@/features/report/report-screen";

export const metadata: Metadata = { title: "Monthly report" };

export default function ReportPage() {
  return <ReportScreen />;
}
