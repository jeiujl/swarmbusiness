import type { Metadata } from "next";
import { RoiView } from "@/components/roi/roi-view";

export const metadata: Metadata = { title: "ROI" };

export default function RoiPage() {
  return <RoiView />;
}
