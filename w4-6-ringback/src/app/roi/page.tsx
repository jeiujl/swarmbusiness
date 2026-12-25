import type { Metadata } from "next";
import { RoiScreen } from "@/features/roi/roi-screen";

export const metadata: Metadata = { title: "ROI calculator" };

export default function RoiPage() {
  return <RoiScreen />;
}
