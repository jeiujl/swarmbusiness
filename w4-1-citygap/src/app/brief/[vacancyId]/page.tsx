import type { Metadata } from "next";
import { Suspense } from "react";
import { BriefLoading, BriefScreen } from "@/components/brief/brief-screen";

export const metadata: Metadata = { title: "Neighborhood Opportunity Brief" };

export default function BriefPage() {
  return (
    <Suspense fallback={<BriefLoading />}>
      <BriefScreen />
    </Suspense>
  );
}
