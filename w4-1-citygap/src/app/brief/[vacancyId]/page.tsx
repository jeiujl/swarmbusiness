import type { Metadata } from "next";
import { Suspense } from "react";
import { BriefLoading, BriefScreen } from "@/components/brief/brief-screen";

export const metadata: Metadata = { title: "Neighborhood Opportunity Brief" };

export default function BriefPage({ params }: PageProps<"/brief/[vacancyId]">) {
  return (
    <Suspense fallback={<BriefLoading />}>
      <Brief params={params} />
    </Suspense>
  );
}

async function Brief({ params }: Pick<PageProps<"/brief/[vacancyId]">, "params">) {
  const { vacancyId } = await params;
  return <BriefScreen vacancyId={decodeURIComponent(vacancyId)} />;
}
