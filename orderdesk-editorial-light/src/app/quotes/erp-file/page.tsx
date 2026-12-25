import type { Metadata } from "next";
import { Suspense } from "react";
import { ErpFileLoading, ErpFileView } from "@/components/quotes/erp-file-view";

export const metadata: Metadata = { title: "ERP file" };

export default function ErpFilePage() {
  return (
    <Suspense fallback={<ErpFileLoading />}>
      <ErpFileView />
    </Suspense>
  );
}
