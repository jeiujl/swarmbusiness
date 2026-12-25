import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogLoading, CatalogView } from "@/components/catalog/catalog-view";

export const metadata: Metadata = { title: "Catalog" };

export default function CatalogPage() {
  return (
    <Suspense fallback={<CatalogLoading />}>
      <CatalogView />
    </Suspense>
  );
}
