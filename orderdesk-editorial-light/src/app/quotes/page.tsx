import type { Metadata } from "next";
import { Suspense } from "react";
import { QuotesLoading } from "@/components/quotes/quotes-loading";
import { QuotesView } from "@/components/quotes/quotes-view";

export const metadata: Metadata = { title: "Quotes" };

export default function QuotesPage() {
  return (
    <Suspense fallback={<QuotesLoading />}>
      <QuotesView />
    </Suspense>
  );
}
