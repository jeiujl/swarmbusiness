import type { Metadata } from "next";
import { ProspectingScreen } from "@/features/prospecting/prospecting-screen";

export const metadata: Metadata = { title: "Prospecting" };

export default function ProspectingPage() {
  return <ProspectingScreen />;
}
