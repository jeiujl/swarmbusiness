import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Neighborhood Opportunity Brief" };

export default function BriefPage({ params }: PageProps<"/brief/[vacancyId]">) {
  return (
    <Suspense>
      <Brief params={params} />
    </Suspense>
  );
}

async function Brief({ params }: Pick<PageProps<"/brief/[vacancyId]">, "params">) {
  const { vacancyId } = await params;
  return <h1 className="p-6 text-display">{vacancyId}</h1>;
}
