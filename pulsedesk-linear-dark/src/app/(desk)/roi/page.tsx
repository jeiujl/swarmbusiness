import type { Metadata } from "next";
import { RoiView } from "@/components/roi/roi-view";

export const metadata: Metadata = { title: "ROI calculator" };

export default function Page() {
  return <RoiView />;
}
